const controls = document.querySelector('#controls');
const statusLine = document.querySelector('#status');
async function run(command) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const state = await chrome.tabs.sendMessage(tab.id, { command });
    controls.hidden = false;
    statusLine.textContent = 'FPS overlay ' + (state.fps ? 'on' : 'off');
    if (command === 'crosshair') window.close();
  } catch {
    controls.hidden = true;
    statusLine.textContent = 'Open Valofy or refresh the game tab to connect.';
  }
}
controls.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (button) run(button.id);
});
run('status');
