const storage = (globalThis.browser ?? chrome).storage.local;
const api = 'https://api.github.com';

async function github(token, path, options = {}) {
  const response = await fetch(api + path, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
  });
  if (!response.ok) {
    if (response.status === 401)
      throw new Error('GitHub rejected the token. Check its value and expiration.');
    throw new Error(`GitHub returned ${response.status}. ${(await response.json()).message}`);
  }
  return response.json();
}

function showError(error) {
  $('#success').prop('hidden', true);
  $('#error').text(error.message).prop('hidden', false);
}

function displayStats(stats = {}) {
  for (const level of ['solved', 'easy', 'medium', 'hard']) {
    $(level === 'solved' ? '#p_solved' : '#p_solved_' + level).text(stats[level] || 0);
  }
}

async function showSetup() {
  const { leethub_token, leethub_hook, mode_type, stats } = await storage.get(null);
  const linked = Boolean(leethub_token && leethub_hook && mode_type === 'commit');
  $('#connect').prop('hidden', Boolean(leethub_token));
  $('#disconnect').prop('hidden', !leethub_token);
  $('#hook_mode').prop('hidden', !leethub_token || linked);
  $('#commit_mode').prop('hidden', !linked);
  if (linked) {
    $('#success').text(`Syncing to ${leethub_hook}/LeetCode`).prop('hidden', false);
    displayStats(stats);
  }
}

$('#connect').on('submit', async event => {
  event.preventDefault();
  const token = $('#token').val().trim();
  const button = $('#connect button').prop('disabled', true);
  try {
    const user = await github(token, '/user');
    await storage.set({ leethub_username: user.login, leethub_token: token });
    $('#token').val('');
    $('#error').prop('hidden', true);
    await showSetup();
  } catch (error) {
    showError(error);
  } finally {
    button.prop('disabled', false);
  }
});

async function unlink(disconnect) {
  const keys = ['leethub_hook', 'repo', 'mode_type', 'stats'];
  if (disconnect) keys.push('leethub_username', 'leethub_token');
  await storage.remove(keys);
  $('#type').val('').trigger('change');
  $('#existing_repo').empty();
  $('#success, #error').prop('hidden', true);
  await showSetup();
}
$('#unlink').on('click', () => unlink(false).catch(showError));
$('#disconnect').on('click', () => unlink(true).catch(showError));

$('#type').on('change', async function () {
  const linking = this.value === 'link';
  $('#new-repo-field').prop('hidden', this.value !== 'new');
  $('#existing-repo-field').prop('hidden', !linking);
  $('#hook_button').prop('disabled', !this.value || linking);
  if (!linking) return;
  try {
    const { leethub_token } = await storage.get('leethub_token');
    const select = $('#existing_repo').empty();
    let page = 1;
    let repos;
    do {
      repos = await github(
        leethub_token,
        `/user/repos?affiliation=owner&per_page=100&page=${page++}`,
      );
      for (const repo of repos) select.append(new Option(repo.full_name, repo.full_name));
    } while (repos.length === 100);
    if (select.find('option[value="maydayv7/learn"]').length) select.val('maydayv7/learn');
    $('#hook_button').prop('disabled', !select.val());
  } catch (error) {
    showError(error);
  }
});

$('#hook_button').on('click', async function () {
  $(this).prop('disabled', true);
  try {
    const { leethub_token } = await storage.get('leethub_token');
    const creating = $('#type').val() === 'new';
    const name = creating ? $('#name').val().trim() : $('#existing_repo').val();
    if (!name) throw new Error('Choose or enter a repository name.');
    const repo = creating
      ? await github(leethub_token, '/user/repos', {
          method: 'POST',
          body: JSON.stringify({ name, private: true, auto_init: true }),
        })
      : await github(leethub_token, '/repos/' + name);
    await storage.set({ leethub_hook: repo.full_name, mode_type: 'commit' });
    $('#error').prop('hidden', true);
    await showSetup();
  } catch (error) {
    showError(error);
  } finally {
    $(this).prop('disabled', false);
  }
});

$('#sync_counts').on('click', async () => {
  try {
    const { leethub_hook, leethub_token } = await storage.get(['leethub_hook', 'leethub_token']);
    const root = `/repos/${leethub_hook}/contents/LeetCode`;
    const stats = { solved: 0, easy: 0, medium: 0, hard: 0, shas: {} };
    async function visit(entries) {
      for (const entry of entries) {
        if (entry.type === 'dir') {
          await visit(
            await github(
              leethub_token,
              `/repos/${leethub_hook}/contents/${entry.path.split('/').map(encodeURIComponent).join('/')}`,
            ),
          );
        } else if (entry.name === 'README.md') {
          const problem = entry.path.split('/').at(-2);
          if (problem === 'LeetCode' || stats.shas[problem]) continue;
          const data = await github(leethub_token, `/repos/${leethub_hook}/git/blobs/${entry.sha}`);
          const level = atob(data.content).match(/<h3>(Easy|Medium|Hard)<\/h3>/i)?.[1];
          if (level) {
            stats.shas[problem] = { 'README.md': entry.sha };
            stats[level.toLowerCase()]++;
            stats.solved++;
          }
        }
      }
    }
    await visit(await github(leethub_token, root));
    if ((await storage.get('leethub_hook')).leethub_hook !== leethub_hook) return;
    await storage.set({ stats });
    displayStats(stats);
    $('#error').prop('hidden', true);
  } catch (error) {
    showError(error);
  }
});

showSetup().catch(showError);
