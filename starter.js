// Copy this into a local coding chat. Nothing runs on the player's device from here.
function starterPrompt(change) {
  return [
    'Help me make a playable change to Saucer Siege. I’m new to coding. Please handle the setup and explain the result in plain English.',
    'If this folder is empty, clone https://github.com/briedle-labs/saucer-siege.git into it. If this is the same project, start from the latest main when clean. If you find other work or a different repository, stop and ask me. Keep all existing edits.',
    change,
    'Keep the game playable by opening index.html directly, on phones and desktops, and as a one-file download. Test the change, run node --test if available and show me the local game. Tell me exactly what to try. Stop there. Do not commit or push while I am trying it.',
    'Only if I reply “publish” after trying it, review the diff and publish just our tested change. Check that origin is briedle-labs/saucer-siege and I have Write access with my own GitHub login. Use my GitHub noreply email for commits in this repository. If access is missing, keep my local work and tell me how to accept the invitation.',
    'Commit only our change, fetch the latest main and rebase if needed. Stop on any conflict or competing edit. Never force-push. Test the combined version, push to main and give me the commit link. Check that https://briedle-labs.github.io/saucer-siege/ serves the update before calling it live.'
  ].join('\n\n')
}

if (typeof module !== 'undefined') module.exports = starterPrompt
