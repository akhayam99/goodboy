export const TERMINAL_FOOT_SCENES = ['terminal-foot', 'terminal-foot-dark'];
export const TERMINAL_FOOT_PANES = [320, 420, 800];
export const TERMINAL_FOOT_WIDTH = 1024;
export const TERMINAL_FOOT_READY = '[data-foot-pane="800"] [data-terminal-run] button';
export const TERMINAL_FOOT_TOLERANCE_PX = 0.5;

export const terminalFootProbe = () =>
  [...document.querySelectorAll('[data-foot-pane]')].map((pane) => {
    const edgesOf = (element) => {
      if (element === null) {
        return null;
      }
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const foot = pane.querySelector('[data-terminal-foot]');
    return {
      width: Number(pane.getAttribute('data-foot-pane')),
      foot: edgesOf(foot),
      folder: edgesOf(foot?.querySelector('[role="combobox"]') ?? null),
      run: edgesOf(foot?.querySelector('[data-terminal-run] button') ?? null),
      headFolders: pane.querySelectorAll('[data-dock-panel-head] [aria-label="Terminal folder"]')
        .length,
    };
  });

const round = (value) => Math.round(value * 10) / 10;

export const terminalFootFailures = ({ scene, panes, tolerance = TERMINAL_FOOT_TOLERANCE_PX }) => {
  const missing = TERMINAL_FOOT_PANES.filter(
    (width) => !panes.some((pane) => pane.width === width),
  );
  const failures = missing.map((width) => ({ scene, width, check: 'no terminal to measure' }));
  for (const { width, foot, folder, run, headFolders } of panes) {
    if (foot === null || folder === null || run === null) {
      failures.push({ scene, width, check: 'the terminal foot holds the folder and Run' });
      continue;
    }
    if (headFolders > 0) {
      failures.push({ scene, width, check: 'the terminal head names no folder' });
    }
    if (folder.right > run.left + tolerance) {
      failures.push({
        scene,
        width,
        check: 'the folder of the terminal ends before Run',
        edges: { folder: round(folder.right), run: round(run.left) },
      });
    }
    if (folder.left < foot.left - tolerance || run.right > foot.right + tolerance) {
      failures.push({
        scene,
        width,
        check: 'the folder and Run stay inside the terminal foot',
        edges: { folder: round(folder.left), run: round(run.right) },
      });
    }
    const drift = Math.abs((folder.top + folder.bottom) / 2 - (run.top + run.bottom) / 2);
    if (drift > 1) {
      failures.push({
        scene,
        width,
        check: 'the folder and Run share one center line',
        drift: round(drift),
      });
    }
  }
  return failures;
};

export const runTerminalFoot = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'terminal-foot' ? TERMINAL_FOOT_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        await open({
          send,
          scene,
          width: TERMINAL_FOOT_WIDTH,
          zoom: 1,
          readySelector: TERMINAL_FOOT_READY,
        });
        const panes = await run(send, terminalFootProbe, null);
        const failures = terminalFootFailures({ scene, panes });
        console.log(`${scene}: ${panes.length} terminals, ${failures.length} foot failures`);
        return { failures, wraps: 0 };
      },
    });
  }
};
