const extension = globalThis.browser ?? chrome;
const storage = extension.storage.local;

// Import settings from installations which predate local storage
extension.runtime.onInstalled.addListener(async () => {
  const local = await storage.get(null);
  if (local.isSync) return;
  const old = await extension.storage.sync.get([
    'leethub_token',
    'leethub_username',
    'stats',
    'leethub_hook',
    'mode_type',
    'custom_commit_message',
  ]);
  for (const key of Object.keys(local)) delete old[key];
  await storage.set({ ...old, isSync: true });
});

async function syncRequest(request) {
  const { leethub_token, leethub_hook, mode_type } = await storage.get([
    'leethub_token',
    'leethub_hook',
    'mode_type',
  ]);
  if (!leethub_token || mode_type !== 'commit' || leethub_hook !== request.repo) {
    throw new Error('Connect to GitHub and link your repository in the LeetHub settings.');
  }
  const parts = request.parts;
  if (
    !Array.isArray(parts) ||
    !parts.length ||
    parts.some(
      part =>
        typeof part !== 'string' || !part || part === '.' || part === '..' || /[/\\]/.test(part),
    )
  )
    throw new Error('Invalid LeetCode path.');

  if (request.action === 'count') {
    const [problem] = parts;
    const { stats = { solved: 0, easy: 0, medium: 0, hard: 0, shas: {} } } =
      await storage.get('stats');
    stats.shas ??= {};
    if (!Object.hasOwn(stats.shas, problem)) {
      stats.shas[problem] = { 'README.md': request.sha };
      stats.solved++;
      const level = request.difficulty?.toLowerCase();
      if (['easy', 'medium', 'hard'].includes(level)) stats[level]++;
      await storage.set({ stats });
    }
    return {};
  }

  const path = ['LeetCode', ...parts].map(encodeURIComponent).join('/');
  const root = `https://api.github.com/repos/${leethub_hook}`;
  const history = request.action === 'history';
  const url = history
    ? root +
      '/commits?' +
      new URLSearchParams({ path: ['LeetCode', ...parts].join('/'), per_page: 10 })
    : root + '/contents/' + path;
  const options = {
    headers: { Authorization: `Bearer ${leethub_token}`, Accept: 'application/vnd.github+json' },
  };
  if (request.action === 'write') {
    options.method = 'PUT';
    options.body = JSON.stringify({
      message: request.message,
      content: request.content,
      sha: request.sha,
    });
  }
  const response = await fetch(url, options);
  return { status: response.status, data: await response.json() };
}

// Count updates from separate tabs must read the previous update's result
let pendingCount = Promise.resolve();
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (
    !['https://leetcode.com', 'https://leetcode.cn'].includes(new URL(sender.url).origin) ||
    !['read', 'write', 'history', 'count'].includes(request?.action)
  )
    return false;
  const run = () => syncRequest(request);
  const result = request.action === 'count' ? pendingCount.then(run) : run();
  if (request.action === 'count') pendingCount = result.catch(() => {});
  result.then(respond, error => respond({ error: error.message }));
  return true;
});
