const switches = {
  'auto-push': ['autoPush', false],
  'use-difficulty-folder': ['useDifficultyFolder', true],
  'use-language-folder': ['useLanguageFolder', false],
  'use-timestamp-filename': ['useTimestampFilename', true],
  'auto-commit-solution-post': ['autoCommitSolutionPost', true],
  'topic-index': ['topicIndex', false],
};

for (const [id, [key, defaultValue]] of Object.entries(switches)) {
  const input = document.getElementById(id);
  chrome.storage.local.get({ [key]: defaultValue }, settings => {
    input.checked = settings[key];
  });
  input.addEventListener('change', () => chrome.storage.local.set({ [key]: input.checked }));
}

chrome.storage.local.get('custom_commit_message', data => {
  $('#custom-commit-msg').val(data.custom_commit_message || '');
});

$('#msg-save-btn').on('click', () => {
  const custom_commit_message = $('#custom-commit-msg').val().trim();
  chrome.storage.local.set({ custom_commit_message }, () => {
    $('#success-message').prop('hidden', false);
    setTimeout(() => $('#success-message').prop('hidden', true), 3000);
  });
});

$('#msg-reset-btn').on('click', () => {
  $('#custom-commit-msg').val('');
  chrome.storage.local.remove('custom_commit_message');
});

/* when variable is clicked, add to custom commit message text area*/
$('.commit-variable').on('click', function () {
  var variableName = $(this).attr('id');
  $('#custom-commit-msg').val(function (index, currentValue) {
    return currentValue + `{${variableName}} `;
  });
});

chrome.storage.local.get('leethub_token', data => {
  const token = data.leethub_token;
  if (token === null || token === undefined) {
    $('#auth_mode').prop('hidden', false);
  } else {
    // To validate user, load user object from GitHub.
    const AUTHENTICATION_URL = 'https://api.github.com/user';

    const xhr = new XMLHttpRequest();
    xhr.addEventListener('readystatechange', function () {
      if (xhr.readyState === 4) {
        if (xhr.status === 200) {
          /* Show MAIN FEATURES */
          chrome.storage.local.get('mode_type', data2 => {
            if (data2 && data2.mode_type === 'commit') {
              $('#commit_mode').prop('hidden', false);
              /* Get problem stats and repo link */
              chrome.storage.local.get(['stats', 'leethub_hook'], data3 => {
                const { stats } = data3;
                if (stats && stats.solved) {
                  $('#p_solved').text(stats.solved);
                  $('#p_solved_easy').text(stats.easy);
                  $('#p_solved_medium').text(stats.medium);
                  $('#p_solved_hard').text(stats.hard);
                }
                const leethubHook = data3.leethub_hook;
                if (leethubHook) {
                  $('#repo_url')
                    .attr('href', 'https://github.com/' + leethubHook)
                    .text(leethubHook);
                }
              });
            } else {
              $('#hook_mode').prop('hidden', false);
            }
          });
        } else if (xhr.status === 401) {
          // A rejected token must be replaced in setup.
          chrome.storage.local.remove(
            ['leethub_token', 'leethub_username', 'mode_type', 'leethub_hook', 'stats'],
            () => {
              $('#auth_mode').prop('hidden', false);
            },
          );
        } else {
          $('#auth_mode')
            .prop('hidden', false)
            .append($('<p>').text('Could not reach GitHub. Check your connection or reconnect.'));
        }
      }
    });
    xhr.open('GET', AUTHENTICATION_URL, true);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.send();
  }
});
