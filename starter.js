// Copy this into a local coding chat. Nothing runs on the player's device from here.
function starterPrompt(change) {
  return [
    'Help me make a playable change to Saucer Siege. I’m new to coding. Please handle the setup and explain the result in plain English.',
    'In an empty folder, clone https://github.com/briedle-labs/saucer-siege.git or extract its source ZIP if Git is unavailable. In an extracted ZIP, save a baseline for our diff. In a clean clone, start from the latest origin/main. Preserve existing work. Stop and ask if you find other edits or a different repository.',
    change,
    'Test index.html directly on phone and desktop layouts. For a one-file copy, serve the folder on localhost, choose Download game and try the saved file offline. Run node --test if Node.js 22 or newer is available. Show me the local game and tell me what to try. Stop there. Do not commit or push while I am trying it.',
    'Only if I reply “publish” after trying it, review our diff. For a ZIP or a branch with unrelated commits, apply just our tested edits to a fresh clone of main. Stop on any conflict or competing edit.',
    'Check that origin is briedle-labs/saucer-siege and my GitHub account has Write access. Set my commit name and GitHub noreply email in this repository only. If access is missing, keep my edits and explain how to accept the invitation.',
    'Commit only our change, fetch the latest main and rebase if needed. Check every outgoing commit and test the combined game. Never force-push. Only push to main if the outgoing changes are ours. Give me the commit link. Check that https://briedle-labs.github.io/saucer-siege/ serves the update before calling it live.'
  ].join('\n\n')
}

if (typeof module !== 'undefined') module.exports = starterPrompt
