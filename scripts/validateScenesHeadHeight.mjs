export const HEAD_HEIGHT_SCENES = [
  { scene: 'run-page-plan', height: 104 },
  { scene: 'run-page-plan-light', height: 104 },
  { scene: 'run-head-lead-1200', height: 104, hasFacts: true, dropped: [] },
  { scene: 'run-head-lead-560', height: 104, hasFacts: true, dropped: ['place'] },
  { scene: 'run-head-lead-420', height: 104, hasFacts: true, dropped: ['place', 'clock'] },
  { scene: 'run-head-agent-1200', height: 104, hasFacts: true, dropped: [] },
  { scene: 'run-head-agent-560', height: 104, hasFacts: true, dropped: ['place'] },
  {
    scene: 'run-head-agent-420',
    height: 104,
    hasFacts: true,
    dropped: ['place', 'provider'],
  },
  { scene: 'run-head-long-1200', height: 104, hasFacts: true, dropped: [] },
  { scene: 'run-head-long-560', height: 104, hasFacts: true, dropped: ['place'] },
  { scene: 'run-head-long-420', height: 104, hasFacts: true, dropped: ['place', 'clock'] },
  { scene: 'session-head-branch', height: 156 },
  { scene: 'session-head-branch-light', height: 156 },
  { scene: 'branch-pr-github', height: 156 },
  { scene: 'session-head-overview', height: 128 },
  { scene: 'session-head-overview-light', height: 128 },
  { scene: 'c05-overview-running', height: 128 },
  { scene: 'overview-full', height: 128 },
  { scene: 'artifacts-rows', height: 128 },
];
export const HEAD_HEIGHT_WIDTH = 1440;
export const HEAD_HEIGHT_READY = '[data-session-head]';
export const HEAD_HEIGHT_TOLERANCE_PX = 1;

export const headHeightProbe = () => {
  const band = document.querySelector('[data-session-head-band]');
  if (band === null) {
    return null;
  }
  const centreOf = (node) => {
    const box = node.getBoundingClientRect();
    return box.top + box.height / 2;
  };
  const rows = [...band.querySelectorAll('[data-slot="pane-title-row"]')].filter(
    (row) => row.getBoundingClientRect().height > 0,
  );
  const offsets = rows.flatMap((row) => {
    const text = row.querySelector('[data-testid="overview-title"], h1');
    return text === null ? [] : [Math.abs(centreOf(text) - centreOf(row))];
  });
  const contentLeftOf = (column) =>
    column.getBoundingClientRect().left +
    (Number.parseFloat(getComputedStyle(column).paddingLeft) || 0);
  const headColumn = band.querySelector('[data-page-column]');
  const bodyColumn =
    [...document.querySelectorAll('[data-page-column]')].find(
      (column) =>
        !band.contains(column) &&
        column.closest('[inert]') === null &&
        column.getBoundingClientRect().height > 0,
    ) ?? null;
  const isShown = (selector) => {
    const box = band.querySelector(selector)?.getBoundingClientRect();
    return box !== undefined && box.width > 0 && box.height > 0;
  };
  const facts = {
    place: 'data-head-place',
    clock: 'data-head-clock',
    provider: 'data-head-provider',
  };
  return {
    droppedFacts: Object.entries(facts).flatMap(([fact, attribute]) =>
      band.querySelector(`[${attribute}]`) === null || isShown(`[${attribute}]`) ? [] : [fact],
    ),
    paneOverflow: Math.max(
      0,
      ...[...document.querySelectorAll('[data-scene-pane]')].map(
        (pane) => pane.getBoundingClientRect().right - window.innerWidth,
      ),
    ),
    lostFacts: ['[data-head-state]', '[data-head-model]'].filter((fact) => !isShown(fact)),
    height: band.getBoundingClientRect().height,
    offCentre: offsets.length === 0 ? 0 : Math.max(...offsets),
    edgeDrift:
      headColumn === null || bodyColumn === null
        ? null
        : Math.abs(contentLeftOf(headColumn) - contentLeftOf(bodyColumn)),
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const headHeightFailures = ({
  scene,
  height,
  hasFacts = false,
  dropped = null,
  measured,
  tolerance = HEAD_HEIGHT_TOLERANCE_PX,
}) => {
  if (measured === null) {
    return [{ scene, check: 'the session head is on screen' }];
  }
  const failures = [];
  if (Math.abs(measured.height - height) > tolerance) {
    failures.push({
      scene,
      check: `the session head and its band are ${height} pixels tall`,
      height: round(measured.height),
    });
  }
  if (hasFacts && measured.lostFacts.length > 0) {
    failures.push({
      scene,
      check: 'the head says the state and the model at every width',
      lost: measured.lostFacts,
    });
  }
  if (dropped !== null && measured.droppedFacts.join() !== dropped.join()) {
    failures.push({
      scene,
      check: 'the head drops the place first, then the clock, then the provider',
      expected: dropped,
      dropped: measured.droppedFacts,
    });
  }
  if ((measured.paneOverflow ?? 0) > tolerance) {
    failures.push({
      scene,
      check: 'the pane stays inside the window',
      overflow: round(measured.paneOverflow),
    });
  }
  if (measured.edgeDrift === null || measured.edgeDrift > tolerance) {
    failures.push({
      scene,
      check: "the head shares the left edge of the page's content",
      drift: measured.edgeDrift === null ? null : round(measured.edgeDrift),
    });
  }
  if (measured.offCentre > tolerance) {
    failures.push({
      scene,
      check: 'the text of each head row sits on the centre of its row',
      offCentre: round(measured.offCentre),
    });
  }
  return failures;
};

export const runHeadHeight = async ({ send, only, measure, open, run }) => {
  for (const { scene, height, hasFacts, dropped } of only === undefined || only === 'head-height'
    ? HEAD_HEIGHT_SCENES
    : []) {
    await measure({
      scene,
      task: async () => {
        await open({
          send,
          scene,
          width: HEAD_HEIGHT_WIDTH,
          zoom: 1,
          readySelector: HEAD_HEIGHT_READY,
        });
        const measured = await run(send, headHeightProbe, null);
        const failures = headHeightFailures({ scene, height, hasFacts, dropped, measured });
        console.log(`${scene}: head ${measured === null ? 'missing' : round(measured.height)}px`);
        return { failures, wraps: 0 };
      },
    });
  }
};
