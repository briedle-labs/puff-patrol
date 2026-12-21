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
4. After [Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) finishes, reload [the game](https://briedle-labs.github.io/saucer-siege/) and choose **Make it yours → Big bang**. On a phone, use **Remix**. You should see the new radius. The normal campaign keeps its original Cannon.

## First push with Claude Code or Codex

In the [team guide](https://briedle-labs.github.io/saucer-siege/build.html#team), pick your Cannon setting, give the first wave comet trails or describe an idea of your own. Choose **Copy prompt**. Open an empty folder in your coding app, or open the project if you already have it. Paste the prompt. It asks the agent to make the change locally and show you how to try it.

Keep asking for changes in the same chat until you like how it plays. Then reply **publish**. The prompt asks the agent to check your GitHub access and commit email, publish only your tested edit and verify the update on the live site. Review any confirmation your app shows before approving it.

For Claude Desktop, choose **Code** and [open the project folder](https://code.claude.com/docs/en/desktop). In a terminal, [start Claude Code](https://code.claude.com/docs/en/quickstart) in that folder. Sign in to GitHub with your own account when prompted. The game itself never needs an AI subscription.

## Prefer commands?

Get the project once.

```sh
git clone https://github.com/briedle-labs/saucer-siege.git
cd saucer-siege
```

Before each edit, use a clean checkout and pull the latest version.

```sh
git switch main
git pull --ff-only origin main
```

Open [index.html](index.html) locally in your browser. No install or server is needed. Edit [presets.js](presets.js), save, refresh and try Big bang. Run the tests with Node.js 22 or newer if available.

```sh
node --test
git diff -- presets.js
git add -- presets.js
git diff --cached
git commit -m "Tune the Big bang preset"
git push origin main
```

If your teammate pushed first, Git may reject your push. That protects both edits. With a clean working folder, run `git fetch origin main` and `git rebase origin/main`. If that succeeds, test the combined game and push again. If you edited the same line, use `git rebase --abort` to get your local commit back while you agree on one version. Never force-push to the shared branch.

## Next round

Take turns. One person can change a loadout in [presets.js](presets.js) while the other draws a new enemy in [sprites.js](sprites.js). For a bigger experiment, push to a separate branch and open a pull request if you want to try it together before it goes live.

To undo a published change, ask your coding app to revert that commit and push the reversal. That keeps everyone’s intervening work in the history.

## Skill improvement

After each use, including unattended runs, check what failed, misled someone or made them repeat work. Leave the skill alone when nothing needs fixing.

- **Clear defect.** Reproduce it, fix the cause within scope and rerun the failing step. If a documented command broke, check whether the command or its instructions are wrong. Keep a test that catches a real regression.
- **Close call.** Try reversible alternatives first. If changing a default or workflow still depends on preference, show the tradeoff, recommend one and ask the person using the skill before changing it. For example, the cheapest winning defense and the easiest one to play can differ.
- **Nobody available.** Keep the current default, record the choice and a reproducible example for review, and continue independent work. Keep private playtest material out of public issues.

Prefer a better control, command or test over another paragraph. Replace stale advice and remove duplication. Edit the source under `.agents/skills/` and keep its `.claude/skills/` copy identical.
