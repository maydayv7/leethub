<p align="center">
  <img src="assets/leethub-128.png" alt="LeetHub icon" width="128" height="128">
</p>

This fork of [LeetHub-3.0](https://github.com/raphaelheinz/LeetHub-3.0) syncs accepted LeetCode submissions to a GitHub repository from Firefox or Chromium.

## Install

Clone the fork or download and extract its source ZIP.

- **Firefox 128 or later** - Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `manifest.json`. See [Firefox XPI](#firefox-xpi) for a persistent installation.
- **Chrome or Chromium 121 or later** - Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the directory containing `manifest.json`.

## Connect GitHub

1. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new). Choose your account as the resource owner, select **Only select repositories**, select **learn**, and grant **Contents → Read and write**.
2. Open the extension, choose **Connect to GitHub**, and paste the token into the setup page. LeetHub validates it with GitHub and stores it in this browser’s local extension storage.
3. Choose **Link an Existing Repository**, select your repo, and click **Get Started**.

The setup page also lets you disconnect the account, change repositories, and sync problem counts for existing solutions.

## Sync

By default, **Submit** sends your solution only to LeetCode.
After LeetCode accepts it, click **Push** to save it to GitHub. In the dynamic layout, you can also open an earlier accepted submission.
**Push** sits to the right of **Submit** in the editor toolbar. It stays disabled until you submit a solution or open a submission. On submission pages without the toolbar, look near the lower-right corner. Right-click **Push** to add a filename suffix such as `-heap`.

To push every accepted submission automatically, turn on **Auto-push** in the extension's **Sync settings**.

For Two Sum in C++, the default layout is:

```text
LeetCode/Easy/0001-two-sum/
├── README.md
└── 0001-two-sum-01-07-2026-22-40-22.cpp
```

The extension creates a missing problem README with the subject `chore(LC): Create Problem README`.
Solution commits use `feat(LC): 0001-two-sum` and include difficulty, file extension, runtime, and memory in the body.
In the dynamic layout, filenames use the submission time in the browser’s local time zone.
Re-syncing the same submission with the same settings skips identical files.

The popup lets you customize the solution commit template, difficulty and language folders, timestamped filenames, and solution posts.
The optional topic index lives in `LeetCode/README.md`.

## Development

Enter `nix-shell` for Node.js and Mozilla’s `web-ext` tools.

```sh
npm run lint-test
web-ext run --target=firefox-desktop
```

### Firefox XPI

```sh
npm ci
npm run build:firefox
```

The build writes `build/leethub-<version>-unsigned.xpi`. For a temporary install, select this file under **Load Temporary Add-on** in Firefox.

Upload the XPI to the [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/addon/submit/) and choose **On your own** for self-distribution. Download the signed XPI, then open `about:addons` and choose **⚙ → Install Add-on From File…**.
