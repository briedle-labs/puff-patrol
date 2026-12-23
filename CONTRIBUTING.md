# Build Saucer Siege together

[Try a change and get your prompt](https://briedle-labs.github.io/saucer-siege/build.html) · [Play the game](https://briedle-labs.github.io/saucer-siege/)

## Join the same project

1. Send the owner your **GitHub username** privately. The owner can invite you to **saucer-siege** with [Write access](https://docs.github.com/en/organizations/managing-user-access-to-your-organizations-repositories/managing-repository-roles/repository-roles-for-an-organization).
2. Accept the invitation while signed in to that account. Both of you now work in [the same repository](https://github.com/briedle-labs/saucer-siege). Each push to `main` updates the public game through GitHub Pages.
3. Check [your GitHub email settings](https://github.com/settings/emails) if you want to keep your email private. Public commits can show the author email. For local edits, use the GitHub-provided `noreply` address in this repository too. [GitHub explains how](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address).

Anyone can play and try a local edit. A link to the game cannot give someone Write access.

## First push in a browser

1. Open the [Cannon lab](https://briedle-labs.github.io/saucer-siege/build.html). Change the blast radius and press **Fire Cannon**. Try to hit all 12 ships.
2. Select **GitHub in a browser**. [Open the editor](https://github.com/briedle-labs/saucer-siege/edit/main/presets.js), find **Big bang** and replace just the number after `radius` with yours. If that number has changed since you started, check with your teammate first.
3. Choose **Commit changes**. Check the one-line edit, write a short message and commit directly to `main`. If GitHub only offers a fork, check which account accepted the invitation.
4. After [Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) finishes, reload [Classic](https://briedle-labs.github.io/saucer-siege/?campaign=classic) and choose **Make it yours → Big bang**. On a phone, use **Remix**. You should see the new radius. The normal campaign keeps its original Cannon.

## First push with Claude Code or Codex

In the [team guide](https://briedle-labs.github.io/saucer-siege/build.html#team), pick your Cannon setting, give the first wave comet trails or describe an idea of your own. Choose **Copy prompt**. Open an empty folder in your coding app, or open the project if you already have it. Paste the prompt. It asks the agent to make the change locally and show you how to try it.

Keep asking for changes in the same chat until you like how it plays. Then reply **publish**. The prompt asks the agent to check your GitHub access and commit email, publish only your tested edit and verify the update on the live site. Review any confirmation your app shows before approving it.

For Claude Desktop, choose **Code** and [open the project folder](https://code.claude.com/docs/en/desktop). In a terminal, [start Claude Code](https://code.claude.com/docs/en/quickstart) in that folder. Sign in to GitHub with your own account when prompted. The game itself never needs an AI subscription.

## Try an edit without Git

[Download the source ZIP](https://github.com/briedle-labs/saucer-siege/archive/refs/heads/main.zip) and extract it. Open [index.html](index.html) in your browser. Choose **Play Classic** in the menu. Edit [presets.js](presets.js), save, refresh and try **Make it yours → Big bang**.

To publish a radius change, use the [GitHub editor](#first-push-in-a-browser). For other edits, follow the clone steps below. Apply just your changes to the latest version and test them again. A ZIP has no Git history.

## Test a one-file download

Opening the source directly lets you play but hides **Download game** and **Save remix**. The browser needs a web address to fetch the files for export. With Python 3 installed, run this in the folder containing `index.html` (use `python3` if needed).

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open [your local game](http://127.0.0.1:8000/?campaign=classic), choose **Download game** and stop the server with Ctrl+C. Open the downloaded HTML file and check your edit. **Share link** opens the published game with your settings. Send the file to share unpublished code.

## Publish with Git

Get the project once.

```sh
git clone https://github.com/briedle-labs/saucer-siege.git
cd saucer-siege
```

Use your own GitHub account when Git asks you to sign in. Set your name and [GitHub noreply address](https://github.com/settings/emails) in this clone. Replace both examples before running the commands.

```sh
git config --local user.name "Your name"
git config --local user.email "YOUR_GITHUB_NOREPLY_ADDRESS"
```

Before each edit, use a clean checkout and pull the latest version. Check for unpublished commits on your branch. If the log lists unrelated work, use a fresh clone for this edit.

```sh
git switch main
git pull --ff-only origin main
git log --oneline origin/main..HEAD
```

Test your change in [index.html](index.html). If you have Node.js 22 or newer, run `node --test`.

This example publishes a Big bang edit in [presets.js](presets.js). For a different change, replace `presets.js` with the files you edited and update the commit message. For example, use `git add -- rules.js` for a change to starting credits. Review the staged edit and outgoing commits before pushing.

```sh
git status --short
git diff
git add -- presets.js
git diff --cached
git commit -m "Tune the Big bang preset"
git log --oneline origin/main..HEAD
git push origin main
```

If your teammate pushed first, Git may reject your push. That protects both edits. With a clean working folder, run `git fetch origin main` and `git rebase origin/main`. If that succeeds, test the combined game and push again. If you edited the same line, use `git rebase --abort` to get your local commit back while you agree on one version. Never force-push to the shared branch.

## Next round

Take turns. One person can change a loadout in [presets.js](presets.js) while the other draws a new enemy in [sprites.js](sprites.js). For a bigger experiment, push to a separate branch and open a pull request if you want to try it together before it goes live.

To undo a published change, ask your coding app to revert that commit and push the reversal. That keeps everyone’s intervening work in the history.

## Skill improvement

After each use, including unattended runs, check what failed, misled someone or made them repeat work. Leave the skill alone when nothing needs fixing.

- **Clear defect.** Reproduce it, fix the cause within scope and rerun the failing step. If a documented command broke, check whether the command or its instructions are wrong. Keep a test that catches a real regression.
- **Close call.** Try reversible alternatives and keep the current default. Finish the task without interrupting anyone or waiting for feedback. Put the tradeoff and your recommendation at the end as an optional idea. For example, the cheapest winning defense and the easiest one to play can differ.

For recurring mistakes, first design away the problem. Next prefer types, then a check that explains the fix, then a behavior test. Reserve written guidance for judgment calls. Replace stale advice and remove duplication. Edit the source under `.agents/skills/` and keep its `.claude/skills/` copy identical. Keep private playtest material out of public issues.
