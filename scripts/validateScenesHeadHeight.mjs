export const HEAD_HEIGHT_SCENES = [
  { scene: 'run-page-plan', height: 100 },
  { scene: 'run-page-plan-light', height: 100 },
  { scene: 'session-head-branch', height: 144 },
  { scene: 'session-head-branch-light', height: 144 },
  { scene: 'session-head-overview', height: 96 },
  { scene: 'session-head-overview-light', height: 96 },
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
  const rows = [
    ...band.querySelectorAll('[data-session-trail], [data-slot="pane-title-row"]'),
  ].filter((row) => row.getBoundingClientRect().height > 0);
  const offsets = rows.flatMap((row) => {
    const text = row.querySelector('[data-testid="overview-title"], h1, [data-crumb-current]');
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
  return {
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
  for (const { scene, height } of only === undefined || only === 'head-height'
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
        const failures = headHeightFailures({ scene, height, measured });
        console.log(`${scene}: head ${measured === null ? 'missing' : round(measured.height)}px`);
        return { failures, wraps: 0 };
      },
    });
  }
};
