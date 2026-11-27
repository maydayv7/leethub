/* Helper function to get the current LeetCode base URL */
function getLeetCodeBaseUrl() {
  const hostname = window.location.hostname;
  return `https://${hostname.includes('leetcode.cn') ? 'leetcode.cn' : 'leetcode.com'}`;
}

/* Enum for languages supported by LeetCode */
const languages = {
  C: '.c',
  'C++': '.cpp',
  'C#': '.cs',
  Bash: '.sh',
  Cangjie: '.cj', // LeetCode CN specific
  Dart: '.dart',
  Elixir: '.ex',
  Erlang: '.erl',
  Go: '.go',
  Java: '.java',
  JavaScript: '.js',
  Javascript: '.js',
  Kotlin: '.kt',
  MySQL: '.sql',
  'MS SQL Server': '.sql',
  Oracle: '.sql',
  PHP: '.php',
  Pandas: '.py',
  PostgreSQL: '.sql',
  Python: '.py',
  Python3: '.py',
  Racket: '.rkt',
  Ruby: '.rb',
  Rust: '.rs',
  Scala: '.scala',
  Swift: '.swift',
  TypeScript: '.ts',
};

// Repo readme section markers for adding problems topic wise
const leetCodeSectionStart = `<!---LeetCode Topics Start-->`;
const leetCodeSectionHeader = `# LeetCode Topics`;
const leetCodeSectionEnd = `<!---LeetCode Topics End-->`;
const defaultRepoReadme = 'Contains topicwise list of solved problems.\n\n';
let difficulty = '';

/* state of upload for progress */
let uploadState = { uploading: false };

/* returns today's date in MM-DD-YYYY format */
function getTodaysDate(today = new Date()) {
  const month = today.getMonth() + 1; // fix months are zero-indexed
  const day = today.getDate();
  const year = today.getFullYear();

  const formattedMonth = month < 10 ? '0' + month : month;
  const formattedDay = day < 10 ? '0' + day : day;

  return `${formattedMonth}-${formattedDay}-${year}`;
}

/* returns time in hh-mm-ss format */
function getTime(today = new Date()) {
  const hours = today.getHours();
  const minutes = today.getMinutes();
  const seconds = today.getSeconds();

  const formattedHours = hours < 10 ? '0' + hours : hours;
  const formattedMinutes = minutes < 10 ? '0' + minutes : minutes;
  const formattedSeconds = seconds < 10 ? '0' + seconds : seconds;

  return `${formattedHours}-${formattedMinutes}-${formattedSeconds}`;
}
const extension = globalThis.browser ?? chrome;
const storage = extension.storage.local;

function encodeContent(text) {
  return btoa(unescape(encodeURIComponent(text)));
}

function problemFolder(settings, problem, level, language) {
  const parts = [];
  if (settings.useLanguageFolder && language) parts.push(language);
  if (settings.useDifficultyFolder && level) parts.push(level);
  return [...parts, problem];
}

async function githubFile(repo, action, parts, fields = {}) {
  const response = await extension.runtime.sendMessage({ repo, action, parts, ...fields });
  if (response.error) throw new Error(response.error);
  return response;
}

// Compute edits against the current file
async function commitFile(repo, parts, message, edit) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await githubFile(repo, 'read', parts);
    if (![200, 404].includes(current.status)) throw new Error(current.data.message);
    const exists = current.status === 200;
    const content = exists ? decodeURIComponent(escape(atob(current.data.content))) : null;
    const updated = edit(content);
    if (updated === content) return current.data.sha;
    const result = await githubFile(repo, 'write', parts, {
      content: encodeContent(updated),
      message,
      sha: exists ? current.data.sha : undefined,
    });
    if ([200, 201].includes(result.status)) return result.data.content.sha;
    if (![409, 422].includes(result.status) || attempt === 2) throw new Error(result.data.message);
  }
}

function solutionMessage(settings, context) {
  const template =
    settings.custom_commit_message?.trim() ||
    'feat(LC): {problemName}\n\nDifficulty: {difficulty}\nSolved in {language}\nTime: {time}\nSpace: {space}';
  return template.replace(/{(\w+)}/g, (match, key) =>
    Object.hasOwn(context, key) ? context[key] : match,
  );
}

function getSettings() {
  return storage.get({
    leethub_hook: '',
    mode_type: '',
    useDifficultyFolder: true,
    useLanguageFolder: false,
    useTimestampFilename: true,
    topicIndex: false,
    autoCommitSolutionPost: true,
    custom_commit_message: '',
  });
}

async function updateTopicIndex(repo, folder, level, topicTags) {
  if (!topicTags?.length) return;
  const problem = folder.at(-1);
  const link = './' + folder.map(encodeURIComponent).join('/') + '/';
  await commitFile(repo, ['README.md'], `docs(LC): Index ${problem}`, content => {
    let markdown = content ?? defaultRepoReadme;
    for (const { name } of topicTags)
      markdown = appendProblemToReadme(name, markdown, link, problem, level);
    return sortTopicsInReadme(markdown);
  });
}

/* Checks if an elem/array exists and has length */
function checkElem(elem) {
  return elem && elem.length > 0;
}

function convertToSlug(string) {
  const a = 'àáâäæãåāăąçćčđďèéêëēėęěğǵḧîïíīįìłḿñńǹňôöòóœøōõőṕŕřßśšşșťțûüùúūǘůűųẃẍÿýžźż·/_,:;';
  const b = 'aaaaaaaaaacccddeeeeeeeegghiiiiiilmnnnnoooooooooprrsssssttuuuuuuuuuwxyyzzz------';
  const p = new RegExp(a.split('').join('|'), 'g');

  return string
    .toString()
    .toLowerCase()
    .replace(/\s+/g, '-') // Replace spaces with -
    .replace(p, c => b.charAt(a.indexOf(c))) // Replace special characters
    .replace(/&/g, '-and-') // Replace & with 'and'
    .replace(/[^\w-]+/g, '') // Remove all non-word characters
    .replace(/--+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start of text
    .replace(/-+$/, ''); // Trim - from end of text
}

function addLeadingZeros(title) {
  const maxTitlePrefixLength = 4;
  var len = title.split('-')[0].length;
  if (len < maxTitlePrefixLength) {
    return '0'.repeat(4 - len) + title;
  }
  return title;
}

function getPushIcon() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '15');
  svg.setAttribute('height', '15');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M8 11V3m-4 4 4-4 4 4M3 13h10');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('stroke-linecap', 'round');
  path.setAttribute('stroke-linejoin', 'round');
  svg.append(path);
  return svg;
}

function getToolTip() {
  const tip = document.createElement('span');
  tip.className = 'leethub-tip';
  tip.hidden = true;
  tip.textContent =
    'Open an accepted submission to push it. Right-click Push to add a filename suffix.';
  const label = document.createElement('label');
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.addEventListener('change', () => {
    storage.set({ dontShowToolTip: true });
    tip.hidden = true;
  });
  label.append(checkbox, 'Hide this tip');
  tip.append(label);
  storage.get('dontShowToolTip').then(({ dontShowToolTip }) => {
    tip.hidden = Boolean(dontShowToolTip);
  });
  return tip;
}

/* Discussion Link - When a user makes a new post, the link is prepended to the README for that problem.*/
document.addEventListener('click', event => {
  const element = event.target;
  const oldPath = window.location.pathname;

  /* Act on Post button click */
  /* Complex since "New" button shares many of the same properties as "Post button */
  if (
    element.classList.contains('icon__3Su4') ||
    (element.parentElement != null &&
      (element.parentElement.classList.contains('icon__3Su4') ||
        element.parentElement.classList.contains('btn-content-container__214G') ||
        element.parentElement.classList.contains('header-right__2UzF')))
  ) {
    setTimeout(function () {
      /* Only post if post button was clicked and url changed */
      if (
        oldPath !== window.location.pathname &&
        oldPath === window.location.pathname.substring(0, oldPath.length) &&
        !Number.isNaN(window.location.pathname.charAt(oldPath.length))
      ) {
        const date = new Date();
        const currentDate = `${date.getDate()}/${date.getMonth()}/${date.getFullYear()} at ${date.getHours()}:${date.getMinutes()}`;
        const addition = `[Discussion Post (created on ${currentDate})](${window.location})  \n`;
        const slug = oldPath.split('/')[2];
        getPostDestination(slug)
          .then(({ repo, folder }) =>
            commitFile(
              repo,
              [...folder, 'README.md'],
              `docs(LC): Discuss ${folder.at(-1)}`,
              content => addition + (content ?? ''),
            ),
          )
          .catch(console.error);
      }
    }, 1000);
  }
});

function LeetCodeV1() {
  this.progressSpinnerElementId = 'leethub_progress_elem';
  this.progressSpinnerElementClass = 'leethub_progress';
}
LeetCodeV1.prototype.init = async function () {};
/* Function for finding and parsing the full code. */
/* - At first find the submission details url. */
/* - Then send a request for the details page. */
/* - Parse the code from the html reponse. */
/* - Parse the stats from the html response (explore section) */
LeetCodeV1.prototype.getCode = function () {
  /* Get the submission details url from the submission page. */
  let submissionURL;
  const e = document.getElementsByClassName('status-column__3SUg');
  if (checkElem(e)) {
    // for normal problem submisson
    const submissionRef = e[1].innerHTML.split(' ')[1];
    submissionURL = getLeetCodeBaseUrl() + submissionRef.split('=')[1].slice(1, -1);
  } else {
    // for a submission in explore section
    const submissionRef = document.getElementById('result-state');
    submissionURL = submissionRef.href;
  }

  if (submissionURL == undefined) {
    return;
  }
  /* Request for the submission details page */
  return fetch(submissionURL)
    .then(res => {
      if (res.status == 200) {
        return res.text();
      } else {
        throw new Error('' + res.status);
      }
    })
    .then(responseText => {
      const doc = new DOMParser().parseFromString(responseText, 'text/html');
      /* the response has a js object called pageData. */
      /* Pagedata has the details data with code about that submission */
      const scripts = doc.getElementsByTagName('script');
      for (let i = 0; i < scripts.length; i++) {
        const text = scripts[i].innerText;
        if (text.includes('pageData')) {
          /* Extract the full code */
          const firstIndex = text.indexOf('submissionCode');
          const lastIndex = text.indexOf('editCodeUrl');
          let slicedText = text.slice(firstIndex, lastIndex);
          /* slicedText has form "submissionCode: 'Details code'" */
          /* Find the index of first and last single inverted coma. */
          const firstInverted = slicedText.indexOf("'");
          const lastInverted = slicedText.lastIndexOf("'");
          /* Extract only the code */
          const codeUnicoded = slicedText.slice(firstInverted + 1, lastInverted);
          /* The code has some unicode. Replacing all unicode with actual characters */
          const code = codeUnicoded.replace(/\\u[\dA-F]{4}/gi, function (match) {
            return String.fromCharCode(parseInt(match.replace(/\\u/g, ''), 16));
          });

          return code;
        }
      }
    });
};
// Returns the language extension
LeetCodeV1.prototype.getLanguageExtension = function () {
  const tag = [
    ...document.getElementsByClassName('ant-select-selection-selected-value'),
    ...document.getElementsByClassName('Select-value-label'),
  ];
  if (tag && tag.length > 0) {
    for (let i = 0; i < tag.length; i += 1) {
      const elem = tag[i].textContent;
      if (elem !== undefined && languages[elem] !== undefined) {
        return languages[elem];
      }
    }
  }
  return null;
};
LeetCodeV1.prototype.getLanguage = function () {
  const tag = [
    ...document.getElementsByClassName('ant-select-selection-selected-value'),
    ...document.getElementsByClassName('Select-value-label'),
  ];
  if (tag && tag.length > 0) {
    for (let i = 0; i < tag.length; i += 1) {
      const elem = tag[i].textContent;
      if (elem !== undefined && languages[elem] !== undefined) {
        return elem;
      }
    }
  }
  return '';
};
/* function to get the notes if there is any
 the note should be opened atleast once for this to work
 this is because the dom is populated after data is fetched by opening the note */
LeetCodeV1.prototype.getNotesIfAny = function () {
  // there are no notes on expore
  if (document.URL.startsWith(`${getLeetCodeBaseUrl()}/explore/`)) return '';

  let notes = '';
  if (
    checkElem(document.getElementsByClassName('notewrap__eHkN')) &&
    checkElem(
      document
        .getElementsByClassName('notewrap__eHkN')[0]
        .getElementsByClassName('CodeMirror-code'),
    )
  ) {
    const notesdiv = document
      .getElementsByClassName('notewrap__eHkN')[0]
      .getElementsByClassName('CodeMirror-code')[0];
    if (notesdiv) {
      for (let i = 0; i < notesdiv.childNodes.length; i++) {
        if (notesdiv.childNodes[i].childNodes.length == 0) continue;
        const text = notesdiv.childNodes[i].childNodes[0].innerText;
        if (text) {
          notes = `${notes}\n${text.trim()}`.trim();
        }
      }
    }
  }
  return notes.trim();
};
// Returns a slugged num+title variation Eg. 0001-two-sum
LeetCodeV1.prototype.getProblemNameSlug = function () {
  const questionElem = document.getElementsByClassName('content__u3I1 question-content__JfgR');
  const questionDescriptionElem = document.getElementsByClassName('question-description__3U1T');
  let questionTitle = 'unknown-problem';
  if (checkElem(questionElem)) {
    let qtitle = document.getElementsByClassName('css-v3d350');
    if (checkElem(qtitle)) {
      questionTitle = qtitle[0].innerHTML;
    }
  } else if (checkElem(questionDescriptionElem)) {
    let qtitle = document.getElementsByClassName('question-title');
    if (checkElem(qtitle)) {
      questionTitle = qtitle[0].innerText;
    }
  }
  return addLeadingZeros(convertToSlug(questionTitle));
};
/* Gets the success state of the solution and updates html elements with new classes */
LeetCodeV1.prototype.getSuccessStateAndUpdate = function () {
  const successTag = document.getElementsByClassName('success__3Ai7');
  const resultState = document.getElementById('result-state');

  // check success state for a normal problem
  if (
    checkElem(successTag) &&
    successTag[0].className === 'success__3Ai7' &&
    successTag[0].innerText.trim() === 'Success'
  ) {
    console.log(successTag[0]);
    successTag[0].classList.add('marked_as_success');
    return true;
  }
  // check success state for a explore section problem
  else if (
    resultState &&
    resultState.className === 'text-success' &&
    resultState.innerText === 'Accepted'
  ) {
    resultState.classList.add('marked_as_success');
    return true;
  }

  return false;
};
/* Parser function for time/space stats */
LeetCodeV1.prototype.parseStats = function () {
  const probStats = document.getElementsByClassName('data__HC-i');
  if (!checkElem(probStats)) {
    return null;
  }
  const time = probStats[0].textContent;
  const timePercentile = probStats[1].textContent;
  const space = probStats[2].textContent;
  const spacePercentile = probStats[3].textContent;

  return {
    time,
    timePercentile: timePercentile.replace(/%$/, ''),
    space,
    spacePercentile: spacePercentile.replace(/%$/, ''),
  };
};
/* Parser function for the question, question title, question difficulty, and tags */
LeetCodeV1.prototype.parseQuestion = function () {
  let questionUrl = window.location.href;
  if (questionUrl.endsWith('/submissions/')) {
    questionUrl = questionUrl.substring(0, questionUrl.lastIndexOf('/submissions/') + 1);
  }
  const questionElem = document.getElementsByClassName('content__u3I1 question-content__JfgR');
  const questionDescriptionElem = document.getElementsByClassName('question-description__3U1T');
  if (checkElem(questionElem)) {
    const qbody = questionElem[0].innerHTML;

    // Problem title.
    let qtitle = document.getElementsByClassName('css-v3d350');
    if (checkElem(qtitle)) {
      qtitle = qtitle[0].innerHTML;
    } else {
      qtitle = 'unknown-problem';
    }

    // Problem difficulty, each problem difficulty has its own class.
    const isHard = document.getElementsByClassName('css-t42afm');
    const isMedium = document.getElementsByClassName('css-dcmtd5');
    const isEasy = document.getElementsByClassName('css-14oi08n');

    if (checkElem(isEasy)) {
      difficulty = 'Easy';
    } else if (checkElem(isMedium)) {
      difficulty = 'Medium';
    } else if (checkElem(isHard)) {
      difficulty = 'Hard';
    }
    // Final formatting of the contents of the README for each problem
    const markdown = `<h2><a href="${questionUrl}">${qtitle}</a></h2><h3>${difficulty}</h3><hr>${qbody}`;
    return markdown;
  } else if (checkElem(questionDescriptionElem)) {
    let questionTitle = document.getElementsByClassName('question-title');
    if (checkElem(questionTitle)) {
      questionTitle = questionTitle[0].innerText;
    } else {
      questionTitle = 'unknown-problem';
    }

    const questionBody = questionDescriptionElem[0].innerHTML;
    const markdown = `<h2>${questionTitle}</h2><hr>${questionBody}`;

    return markdown;
  }
};
function progressAnchor(id, className) {
  const anchor =
    document.getElementById('leethub_progress_anchor_element') ?? document.createElement('span');
  anchor.id = 'leethub_progress_anchor_element';
  const indicator = document.createElement('span');
  indicator.id = id;
  indicator.className = className;
  indicator.setAttribute('role', 'img');
  indicator.setAttribute('aria-label', 'Syncing to GitHub');
  anchor.replaceChildren(indicator);
  return anchor;
}

/* Injects a spinner on left side to the "Run Code" button */
LeetCodeV1.prototype.startSpinner = function () {
  try {
    this.insertToAnchorElement(
      progressAnchor(this.progressSpinnerElementId, this.progressSpinnerElementClass),
    );
    uploadState.uploading = true;
  } catch (error) {
    console.log(error);
  }
};
/* Inserts an anchor element that is specific to the page you are on (Eg. Explore) */
LeetCodeV1.prototype.insertToAnchorElement = function (elem) {
  if (document.URL.startsWith('${getLeetCodeBaseUrl()}/explore/')) {
    const action = document.getElementsByClassName('action');
    if (
      checkElem(action) &&
      checkElem(action[0].getElementsByClassName('row')) &&
      checkElem(action[0].getElementsByClassName('row')[0].getElementsByClassName('col-sm-6')) &&
      action[0].getElementsByClassName('row')[0].getElementsByClassName('col-sm-6').length > 1
    ) {
      const target = action[0]
        .getElementsByClassName('row')[0]
        .getElementsByClassName('col-sm-6')[1];
      elem.className = 'pull-left';
      if (target.childNodes.length > 0) target.childNodes[0].prepend(elem);
    }
  } else {
    if (checkElem(document.getElementsByClassName('action__38Xc'))) {
      const target = document.getElementsByClassName('action__38Xc')[0];
      elem.className = 'runcode-wrapper__8rXm';
      if (target.childNodes.length > 0) target.childNodes[0].prepend(elem);
    }
  }
};
/* Creates a ✔️ tick mark before "Run Code" button signaling LeetHub has done its job */
LeetCodeV1.prototype.markUploaded = function () {
  const elem = document.getElementById(this.progressSpinnerElementId);
  if (elem) {
    elem.className = '';
    elem.dataset.result = 'ok';
    elem.textContent = '✓';
    elem.setAttribute('aria-label', 'Synced to GitHub');
    elem.title = 'Synced to GitHub';
  }
};
/* Creates a ❌ failed tick mark before "Run Code" button signaling that upload failed */
LeetCodeV1.prototype.markUploadFailed = function (message) {
  const elem = document.getElementById(this.progressSpinnerElementId);
  if (elem) {
    elem.className = '';
    elem.dataset.result = 'error';
    elem.textContent = '×';
    elem.title = message;
    elem.setAttribute('aria-label', message);
  }
};
/**
 * Injects the interceptor script into the page's "Main World"
 * and listens for messages from the injected script
 */
LeetCodeV2.prototype.injectAndListen = function () {
  window.addEventListener('leetHubSubmissionId', event => {
    if (document.querySelector('[data-cy="submit-code-btn"]')) return;
    const id = Number(event.detail);
    if (Number.isSafeInteger(id) && id > 0) this.processSubmission(id);
  });

  window.addEventListener('leetHubSolutionPost', event => {
    const { questionSlug, content, title } = JSON.parse(event.detail);
    this.handleSolutionPost(questionSlug, content, title);
  });
};

// The main function that handles the entire commit process based on the submissionId
LeetCodeV2.prototype.processSubmission = function (submissionId) {
  const slug = window.location.pathname.split('/')[2];
  this.lastSubmission = { slug, id: submissionId };
  this.queueSync(undefined, submissionId);
};

LeetCodeV2.prototype.queueSync = function (suffix, id) {
  this.pending = this.pending.then(() => loader(this, suffix, id));
  return this.pending;
};

function LeetCodeV2() {
  this.pending = Promise.resolve();
  this.progressSpinnerElementId = 'leethub_progress_elem';
  this.progressSpinnerElementClass = 'leethub_progress';
  this.injectAndListen();
}
LeetCodeV2.prototype.init = async function (id) {
  const selected = window.location.pathname.match(/\/submissions\/(?:detail\/)?(\d+)\/?$/);
  const slug = window.location.pathname.split('/')[2];
  const recent = this.lastSubmission?.slug === slug ? this.lastSubmission?.id : null;
  const submissionId = Number(id ?? selected?.[1] ?? recent);
  if (!submissionId) throw new Error('Open an accepted submission or submit again.');
  // Query for getting the solution runtime and memory stats, the code, the coding language, the question id, question title and question difficulty
  const isCN = getLeetCodeBaseUrl() === 'https://leetcode.cn';
  const submissionDetailsQuery = {
    query: isCN
      ? `
query submissionDetails($submissionId: ID!) {
  submissionDetail(submissionId: $submissionId) {
    code
    timestamp
    statusDisplay
    isMine
    lang
    langVerboseName
    runtimeDisplay: runtime
    memoryDisplay: memory

    memory: rawMemory

    runtimePercentile
    memoryPercentile

    question {
      questionId
      titleSlug
      hasFrontendPreview
    }

    user {
      realName
      userAvatar
      userSlug
    }

    passedTestCaseCnt
    totalTestCaseCnt

    ... on GeneralSubmissionNode {
      outputDetail {
        codeOutput
        expectedOutput
        input
        compileError
        runtimeError # in outputDetail
        lastTestcase
      }
    }
  }
}`
      : '\n    query submissionDetails($submissionId: Int!) {\n  submissionDetails(submissionId: $submissionId) {\n    runtime\n    runtimeDisplay\n    runtimePercentile\n    runtimeDistribution\n    memory\n    memoryDisplay\n    memoryPercentile\n    memoryDistribution\n    code\n    timestamp\n    statusCode\n    lang {\n      name\n      verboseName\n    }\n    question {\n      questionId\n    questionFrontendId\n    title\n    titleSlug\n    content\n    difficulty\n    }\n    notes\n    topicTags {\n      tagId\n      slug\n      name\n    }\n    runtimeError\n  }\n}\n    ',
    variables: { submissionId: submissionId },
    operationName: 'submissionDetails',
  };
  const data = await leetcodeQuery(submissionDetailsQuery);
  const submissionDetailsData = isCN ? data.submissionDetail : data.submissionDetails;
  if (!submissionDetailsData)
    throw new Error('Open a submission available to your LeetCode account.');
  if (
    isCN
      ? submissionDetailsData?.statusDisplay !== 'Accepted'
      : submissionDetailsData?.statusCode !== 10
  ) {
    throw new Error('Only accepted submissions can be synced.');
  }
  this.submissionData = submissionDetailsData;

  const questionDetailsQuery = {
    query:
      '\n    query questionDetail($titleSlug: String!) {\n  question(titleSlug: $titleSlug) {\n    title\n    titleSlug\n    questionId\n    questionFrontendId\n    questionTitle\n    translatedTitle\n    content\n    translatedContent\n    categoryTitle\n    difficulty\n    stats\n    topicTags {\n      name\n      slug\n      translatedName\n    }\n  }\n}\n',
    variables: { titleSlug: this.submissionData.question.titleSlug },
    operationName: 'questionDetail',
  };
  const { question: questionDetailsData } = await leetcodeQuery(questionDetailsQuery);
  this.questionDetails = questionDetailsData;
  if (isCN) Object.assign(this.submissionData.question, questionDetailsData);
};
LeetCodeV2.prototype.getCode = function () {
  if (this.submissionData != null) {
    return this.submissionData.code;
  }

  const code = document.getElementsByTagName('code');
  if (!checkElem(code)) {
    return null;
  }

  return code[0].innerText;
};
LeetCodeV2.prototype.getLanguageExtension = function () {
  if (this.submissionData != null) {
    return languages[this.submissionData.lang.verboseName ?? this.submissionData.langVerboseName];
  }

  const tag = document.querySelector('button[id^="headlessui-listbox-button"]');
  if (!tag) {
    throw new Error('No language button found');
  }

  const lang = tag.innerText;
  if (languages[lang] === undefined) {
    throw new Error('Unknown Language: ' + { lang });
  }

  return languages[lang];
};
LeetCodeV2.prototype.getLanguage = function () {
  if (this.submissionData != null) {
    return this.submissionData.lang.verboseName ?? this.submissionData.langVerboseName;
  }
  return '';
};

LeetCodeV2.prototype.getNotesIfAny = function () {};

LeetCodeV2.prototype.extractQuestionNumber = function () {
  return this.submissionData.question.questionFrontendId ?? this.submissionData.question.questionId;
};

// Gets a formatted problem name slug from the LeetCodeV2 instance
LeetCodeV2.prototype.getProblemNameSlug = function () {
  const slugTitle = this.submissionData.question.titleSlug;
  const qNum = this.extractQuestionNumber();
  return addLeadingZeros(qNum + '-' + slugTitle);
};

LeetCodeV2.prototype.parseStats = function () {
  if (this.submissionData != null) {
    const runtimePercentile =
      Math.round((this.submissionData.runtimePercentile + Number.EPSILON) * 100) / 100;
    const spacePercentile =
      Math.round((this.submissionData.memoryPercentile + Number.EPSILON) * 100) / 100;
    return {
      time: this.submissionData.runtimeDisplay,
      timePercentile: runtimePercentile,
      space: this.submissionData.memoryDisplay,
      spacePercentile: spacePercentile,
      problemTopic: this.questionDetails?.topicTags?.[0]?.name ?? 'UNKNOWN',
    };
  }

  // Doesn't work unless we wait for page to finish loading
  setTimeout(() => {}, 1000);
  const probStats = document.getElementsByClassName('flex w-full pb-4')[0].innerText.split('\n');
  if (!checkElem(probStats)) {
    return null;
  }

  const time = probStats[1];
  const timePercentile = probStats[3];
  const space = probStats[5];
  const spacePercentile = probStats[7];

  return {
    time,
    timePercentile: timePercentile.replace(/%$/, ''),
    space,
    spacePercentile: spacePercentile.replace(/%$/, ''),
  };
};
LeetCodeV2.prototype.parseQuestion = function () {
  let markdown;
  if (this.submissionData != null) {
    const questionUrl =
      getLeetCodeBaseUrl() + '/problems/' + this.submissionData.question.titleSlug + '/';
    const qTitle = `${this.extractQuestionNumber()}. ${this.submissionData.question.title}`;
    const qBody = this.parseQuestionDescription();

    difficulty = this.submissionData.question.difficulty;

    // Final formatting of the contents of the README for each problem
    markdown = `<h2><a href="${questionUrl}">${qTitle}</a></h2><h3>${difficulty}</h3><hr>${qBody}`;
  } else {
    // TODO: get the README markdown via scraping
    markdown = null;
  }

  return markdown;
};
LeetCodeV2.prototype.parseQuestionTitle = function () {
  if (this.submissionData != null) {
    return this.submissionData.question.title;
  }

  let questionTitle = document
    .getElementsByTagName('title')[0]
    .innerText.split(' ')
    .slice(0, -2)
    .join(' ');

  if (questionTitle === '') {
    questionTitle = 'unknown-problem';
  }

  return questionTitle;
};
LeetCodeV2.prototype.parseQuestionDescription = function () {
  if (this.submissionData != null) {
    return this.submissionData.question.content;
  }

  const description = document.getElementsByName('description');
  if (!checkElem(description)) {
    return null;
  }
  return description[0].content;
};
LeetCodeV2.prototype.parseDifficulty = function () {
  if (this.submissionData != null) {
    return this.submissionData.question.difficulty;
  }

  const diffElement = document.getElementsByClassName('mt-3 flex space-x-4');
  if (checkElem(diffElement)) {
    return diffElement[0].children[0].innerText;
  }
  // Else, nothing we can do
  return 'unknown';
};
LeetCodeV2.prototype.startSpinner = function () {
  this.insertToAnchorElement(
    progressAnchor(this.progressSpinnerElementId, this.progressSpinnerElementClass),
  );
  uploadState.uploading = true;
};
LeetCodeV2.prototype.insertToAnchorElement = function (elem) {
  const button =
    document.getElementById('manualGitSubmit') ??
    document.querySelector('[data-e2e-locator="console-submit-button"]');
  button?.before(elem);
};
LeetCodeV2.prototype.markUploaded = LeetCodeV1.prototype.markUploaded;
LeetCodeV2.prototype.markUploadFailed = LeetCodeV1.prototype.markUploadFailed;

LeetCodeV2.prototype.addManualSubmitButton = function () {
  let elem = document.getElementById('manualGitSubmit');
  const domain = document.URL.match(/:\/\/(www\.)?(.[^/:]+)/)[2].split('.')[0];
  if (
    elem ||
    domain != 'leetcode' ||
    !/\/(problems|submissions)\//.test(window.location.pathname)
  ) {
    return;
  }

  if (
    !document.querySelector(
      'button.ml-auto svg.fa-bookmark, [data-e2e-locator="console-submit-button"]',
    ) &&
    !/\/submissions\/(?:detail\/)?\d+/.test(window.location.pathname)
  )
    return;

  const controls = document.createElement('span');
  controls.className = 'leethub-controls';
  const submitButton = document.createElement('button');
  submitButton.type = 'button';
  submitButton.id = 'manualGitSubmit';
  submitButton.append(getPushIcon(), 'Push');
  controls.append(submitButton, getToolTip());
  submitButton.addEventListener('click', () => this.queueSync());
  submitButton.addEventListener('contextmenu', event => {
    event.preventDefault();
    const suffix = prompt(
      'Add a suffix for this solution file, i.e., -bfs, -dfs. \r\nWe don\'recommend includes special character except for "-".',
    );
    if (isValidSuffix(suffix)) {
      this.queueSync(suffix);
    }
  });

  const anchor =
    document.querySelector('button.ml-auto svg.fa-bookmark')?.closest('button') ??
    document.querySelector('[data-e2e-locator="console-submit-button"]');
  if (anchor) {
    anchor.before(controls);
  } else if (/\/submissions\/(?:detail\/)?\d+/.test(window.location.pathname)) {
    controls.classList.add('leethub-floating');
    document.body.append(controls);
  }
};

/* Validate if string can be added as suffix */
function isValidSuffix(string) {
  if (!string || string.length > 100 || /[/\\]/.test(string)) {
    return false;
  }
  return true;
}

async function waitForResult(leetCode, submissionId) {
  // A manual push reads the verdict from submissionDetails for the selected ID
  if (leetCode instanceof LeetCodeV2 && !submissionId) return;
  for (let attempt = 0; attempt < 60; attempt++) {
    if (submissionId) {
      const response = await fetch(`/submissions/detail/${submissionId}/check/`);
      if (!response.ok)
        throw new Error(`LeetCode returned ${response.status} checking the submission.`);
      const result = await response.json();
      if (result.state === 'SUCCESS') {
        if (result.status_code !== 10) throw new Error('Only accepted submissions can be synced.');
        return;
      }
    } else if (leetCode.getSuccessStateAndUpdate()) return;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error(
    'Timed out waiting for the LeetCode verdict. Open the accepted submission to retry.',
  );
}

const loader = async (leetCode, suffix, submissionId) => {
  if (uploadState.uploading) return;
  leetCode.startSpinner();
  try {
    await waitForResult(leetCode, submissionId);
    await leetCode.init(submissionId);

    const probStats = leetCode.parseStats();
    if (!probStats) {
      throw new Error('Could not get submission stats');
    }

    const probStatement = leetCode.parseQuestion();
    if (!probStatement) {
      throw new Error('Could not find problem statement');
    }

    const problemName = leetCode.getProblemNameSlug();
    const settings = await getSettings();
    const repo = settings.leethub_hook;
    const level = difficulty;
    const language = leetCode.getLanguageExtension();
    if (!language) {
      throw new Error('Could not find language');
    }
    const folder = problemFolder(settings, problemName, level, leetCode.getLanguage());
    const code = await leetCode.getCode();
    if (!code) throw new Error('No solution code found');
    const readmeSha = await commitFile(
      repo,
      [...folder, 'README.md'],
      'chore(LC): Create Problem README',
      existing => existing ?? probStatement,
    );
    const notes = leetCode.getNotesIfAny();
    if (notes)
      await commitFile(
        repo,
        [...folder, 'NOTES.md'],
        `docs(LC): Attach notes for ${problemName}`,
        () => notes,
      );
    const submitted = leetCode.submissionData?.timestamp;
    const date = submitted ? new Date(Number(submitted) * 1000) : new Date();
    const commitMsg = solutionMessage(settings, {
      time: `${probStats.time} (${probStats.timePercentile}%)`,
      space: `${probStats.space} (${probStats.spacePercentile}%)`,
      language,
      problemName,
      difficulty: level,
      date: getTodaysDate(date),
      problemTopic: probStats.problemTopic ?? 'UNKNOWN',
    });
    const { useTimestampFilename } = settings;

    let fileName;
    if (useTimestampFilename) {
      const timestamp = `${getTodaysDate(date)}-${getTime(date)}`.replace(/[:\s]/g, '--');
      fileName = suffix
        ? `${problemName}${suffix}-${timestamp}${language}`
        : `${problemName}-${timestamp}${language}`;
    } else {
      fileName = suffix ? `${problemName}${suffix}${language}` : `${problemName}${language}`;
    }

    await commitFile(repo, [...folder, fileName], commitMsg, () => code);
    await githubFile(repo, 'count', [problemName], { difficulty: level, sha: readmeSha });
    if (settings.topicIndex)
      await updateTopicIndex(repo, folder, level, leetCode.questionDetails?.topicTags);
    uploadState.uploading = false;
    leetCode.markUploaded();
  } catch (err) {
    uploadState.uploading = false;
    leetCode.markUploadFailed(err.message);
    console.error(err);
  }
};

// Register the submission listener before LeetCode finishes mounting the editor
const modern = new LeetCodeV2();
let legacySubmit;
function attachButtons() {
  const button = document.querySelector('[data-cy="submit-code-btn"]');
  if (button && button !== legacySubmit) {
    legacySubmit = button;
    const legacy = new LeetCodeV1();
    button.addEventListener('click', () => loader(legacy));
  } else if (!button && !document.getElementById('manualGitSubmit')) {
    modern.addManualSubmitButton();
  }
}
new MutationObserver(attachButtons).observe(document.body, { childList: true, subtree: true });
attachButtons();

function appendProblemToReadme(topic, markdownFile, url, problem, difficulty) {
  const topicHeader = `## ${topic}`;
  const topicTableHeader = `\n${topicHeader}\n| Problem Name | Difficulty |\n| ------- | ------- |\n`;
  const newRow = `| [${problem}](${url}) | ${difficulty} |\n`;

  // Check if the LeetCode Section exists, or add it
  if (!markdownFile.includes(leetCodeSectionStart)) {
    markdownFile +=
      '\n' + [leetCodeSectionStart, leetCodeSectionHeader, leetCodeSectionEnd].join('\n');
  }

  // Get LeetCode section and the Before & After sections
  const beforeSection = markdownFile.slice(0, markdownFile.indexOf(leetCodeSectionStart));
  const afterSection = markdownFile.slice(
    markdownFile.indexOf(leetCodeSectionEnd) + leetCodeSectionEnd.length,
  );

  let leetCodeSection = markdownFile.slice(
    markdownFile.indexOf(leetCodeSectionStart) + leetCodeSectionStart.length,
    markdownFile.indexOf(leetCodeSectionEnd),
  );

  // Check if topic table exists, or add it
  let topicTableIndex = leetCodeSection.indexOf(topicHeader);
  if (topicTableIndex === -1) {
    leetCodeSection += topicTableHeader;
    topicTableIndex = leetCodeSection.indexOf(topicHeader);
  }

  // Get the Topic table. If topic table was just added, then its end === LeetCode Section end
  const endTopicString = leetCodeSection.slice(topicTableIndex).match(/\|\n[^|]/)?.[0];
  const endTopicIndex =
    endTopicString != null ? leetCodeSection.indexOf(endTopicString, topicTableIndex + 1) : -1;
  let topicTable =
    endTopicIndex === -1
      ? leetCodeSection.slice(topicTableIndex)
      : leetCodeSection.slice(topicTableIndex, endTopicIndex + 1);
  topicTable = topicTable.trim();

  // Check if the problem exists in topic table, prevent duplicate add
  const problemIndex = topicTable.indexOf(problem);
  if (problemIndex !== -1) {
    return markdownFile;
  }

  // Append problem to the Topic
  topicTable = [topicTable, newRow, '\n'].join('\n');

  // Replace the old Topic table with the updated one in the markdown file
  leetCodeSection =
    leetCodeSection.slice(0, topicTableIndex) +
    topicTable +
    (endTopicIndex === -1 ? '' : leetCodeSection.slice(endTopicIndex + 1));

  markdownFile = [
    beforeSection,
    leetCodeSectionStart,
    leetCodeSection,
    leetCodeSectionEnd,
    afterSection,
  ].join('');

  return markdownFile;
}

// Sorts each Topic table by the problem number
function sortTopicsInReadme(markdownFile) {
  let beforeSection = markdownFile.slice(0, markdownFile.indexOf(leetCodeSectionStart));
  const afterSection = markdownFile.slice(
    markdownFile.indexOf(leetCodeSectionEnd) + leetCodeSectionEnd.length,
  );

  // Matches any text between the start and end tags
  const leetCodeSection = markdownFile.match(
    new RegExp(`${leetCodeSectionStart}([\\s\\S]*)${leetCodeSectionEnd}`),
  )?.[1];
  if (leetCodeSection == null) throw new Error('LeetCodeTopicSectionNotFound');

  // Remove the header
  let topics = leetCodeSection.trim().split('## ');
  topics.shift();

  // Get Array<sorted-topic>
  topics = topics.map(section => {
    let lines = section.trim().split('\n');

    // Get the problem topic
    const topic = lines.shift();

    // Check if topic exists elsewhere
    let topicHeaderIndex = markdownFile.indexOf(`## ${topic}`);
    let leetCodeSectionStartIndex = markdownFile.indexOf(leetCodeSectionStart);
    if (topicHeaderIndex >= 0 && topicHeaderIndex < leetCodeSectionStartIndex) {
      const endTopicString = markdownFile.slice(topicHeaderIndex).match(/\|\n[^|]/)?.[0];
      if (endTopicString == null) throw new Error('EndOfTopicNotFound');

      // Get the old problems for merge
      const endTopicIndex = markdownFile.indexOf(endTopicString, topicHeaderIndex + 1);
      const topicSection = markdownFile.slice(topicHeaderIndex, endTopicIndex + 1);
      const problemsToMerge = topicSection.trim().split('\n').slice(3);

      // Merge previously solved problems and removes duplicates
      lines = lines.concat(problemsToMerge).reduce((array, element) => {
        if (!array.includes(element)) {
          array.push(element);
        }
        return array;
      }, []);

      // Delete the old topic section after merging
      beforeSection =
        markdownFile.slice(0, topicHeaderIndex) +
        markdownFile.slice(endTopicIndex + 1, markdownFile.indexOf(leetCodeSectionStart));
    }

    // Remove the header and header separator
    lines = lines.slice(2);

    lines.sort((a, b) => {
      let numA = parseInt(a.match(/\/(\d+)-/)[1]);
      let numB = parseInt(b.match(/\/(\d+)-/)[1]);
      return numA - numB;
    });

    // Reconstruct the topic
    return ['## ' + topic]
      .concat('| Problem Name | Difficulty |', '| ------- | ------- |', lines)
      .join('\n');
  });

  // Reconstruct the file
  markdownFile =
    beforeSection +
    [leetCodeSectionStart, leetCodeSectionHeader, ...topics, leetCodeSectionEnd].join('\n') +
    afterSection;

  return markdownFile;
}

// Function to convert questionSlug to problemName using the same logic as LeetHub
async function leetcodeQuery(payload) {
  const csrf = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1];
  const headers = { 'Content-Type': 'application/json' };
  if (csrf) headers['X-CSRFToken'] = csrf;
  const response = await fetch(getLeetCodeBaseUrl() + '/graphql/', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error(`LeetCode returned ${response.status}.`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors[0].message);
  return data;
}

async function getPostDestination(slug) {
  const settings = await getSettings();
  const data = await leetcodeQuery({
    query:
      'query($slug: String!) { question(titleSlug: $slug) { questionFrontendId titleSlug difficulty } }',
    variables: { slug },
  });
  const { questionFrontendId, titleSlug, difficulty } = data.question;
  const problem = addLeadingZeros(questionFrontendId + '-' + titleSlug);
  const language = document.querySelector('button[id^="headlessui-listbox-button"]')?.innerText;
  return {
    repo: settings.leethub_hook,
    folder: problemFolder(settings, problem, difficulty, language),
  };
}

LeetCodeV2.prototype.handleSolutionPost = async function (slug, content, title) {
  try {
    if (!(await getSettings()).autoCommitSolutionPost) return;
    const { repo, folder } = await getPostDestination(slug);
    const history = await githubFile(repo, 'history', folder);
    const previous =
      history.status === 200 &&
      history.data
        .map(entry => entry.commit.message)
        .find(
          message =>
            !/^(chore|docs)\(LC\):|Create readme|Attach Notes|Prepend discussion|solution post/i.test(
              message,
            ),
        );
    await commitFile(
      repo,
      [...folder, 'Solution.md'],
      previous || `docs(LC): Add solution post for ${folder.at(-1)}`,
      () => `# ${title}\n\n${content}`,
    );
  } catch (error) {
    console.error('Could not sync solution post', error);
  }
};
