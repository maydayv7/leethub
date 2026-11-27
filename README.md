# LeetHub

This fork of [LeetHub-3.0](https://github.com/raphaelheinz/LeetHub-3.0) syncs accepted LeetCode submissions to a GitHub repository from Firefox or Chromium.

## Install

Clone the fork or download and extract its source ZIP.

- **Firefox 128 or later** — Open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `manifest.json`. Firefox removes temporary add-ons at restart. A persistent installation in standard Firefox requires a [Mozilla-signed build](https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/).
- **Chrome or Chromium 121 or later** — Open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the directory containing `manifest.json`.

## Connect GitHub

1. Create a [fine-grained personal access token](https://github.com/settings/personal-access-tokens/new). Choose your account as the resource owner, select **Only select repositories**, select **learn**, and grant **Contents → Read and write**.
2. Open the extension, choose **Connect to GitHub**, and paste the token into the setup page. LeetHub validates it with GitHub and stores it in this browser’s local extension storage.
3. Choose **Link an Existing Repository**, select your repo, and click **Get Started**.

The setup page also lets you disconnect the account, change repositories, and sync problem counts for existing solutions.

## Sync

Submit an accepted solution on LeetCode.
In the dynamic layout, you can also open an accepted submission and click **Push** beside the bookmark button.
Right-click **Push** to supply a filename suffix such as `-heap`.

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
