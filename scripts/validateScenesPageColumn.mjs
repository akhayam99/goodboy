export const PAGE_COLUMN_SCENES = [
  { scene: 'c05-overview-running', kind: 'reading' },
  { scene: 'c12-tasks-all', kind: 'reading' },
  { scene: 'artifacts-rows', kind: 'reading' },
  { scene: 'overview-full', kind: 'reading' },
  { scene: 'board', kind: 'board' },
  { scene: 'meetings-list', kind: 'reading' },
  { scene: 'meeting-transcript', kind: 'reading' },
];
export const PAGE_COLUMN_WIDTHS = [1440, 1920];
export const PAGE_COLUMN_READY = '[data-page-header], [data-session-head]';
export const PAGE_COLUMN_FRAME_PX = 1008;
export const PAGE_COLUMN_GUTTER_PX = 24;
export const BOARD_FRAME_PX = 1440 + 2 * PAGE_COLUMN_GUTTER_PX;
export const PAGE_COLUMN_TOLERANCE_PX = 1;

export const pageColumnProbe = () => {
  const isShown = (element) => element.getBoundingClientRect().width > 0;
  const head = document.querySelector('[data-page-header], [data-session-head]');
  const title = head?.querySelector('h1') ?? null;
  if (head === null || title === null) {
    return null;
  }
  const lanes = [...document.querySelectorAll('[data-lane]')].filter(isShown);
  const column = lanes.length > 0 ? head : head.closest('[data-page-column]');
  if (column === null) {
    return null;
  }
  const box = column.getBoundingClientRect();
  const pane = (
    column.closest('[data-studio-detail], [data-container="page"]') ?? document.body
  ).getBoundingClientRect();
  return {
    left: box.left,
    right: box.right,
    width: box.width,
    paneLeft: pane.left,
    paneRight: pane.right,
    gutter: Number.parseFloat(getComputedStyle(column).paddingLeft) || 0,
    title: title.getBoundingClientRect().left,
    firstLane: lanes[0]?.getBoundingClientRect().left ?? null,
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const pageColumnFailures = ({
  scene,
  width,
  kind,
  measured,
  tolerance = PAGE_COLUMN_TOLERANCE_PX,
}) => {
  if (measured === null) {
    return [{ scene, width, check: 'the page column and its title are on screen' }];
  }
  const before = measured.left - measured.paneLeft;
  const after = measured.paneRight - measured.right;
  const isCentred = Math.abs(before - after) <= tolerance;
  if (kind === 'board') {
    const isOnLane =
      measured.firstLane !== null && Math.abs(measured.title - measured.firstLane) <= tolerance;
    const room = measured.paneRight - measured.paneLeft - 2 * PAGE_COLUMN_GUTTER_PX;
    const frame = Math.min(room, BOARD_FRAME_PX);
    return [
      ...(Math.abs(measured.width - frame) <= tolerance
        ? []
        : [
            {
              scene,
              width,
              check: `the board fills its pane up to ${BOARD_FRAME_PX} pixels`,
              columnWidth: round(measured.width),
              expected: round(frame),
            },
          ]),
      ...(isOnLane
        ? []
        : [
            {
              scene,
              width,
              check: "the title starts on the first lane's edge",
              title: round(measured.title),
              lane: measured.firstLane === null ? null : round(measured.firstLane),
            },
          ]),
      ...(isCentred
        ? []
        : [
            {
              scene,
              width,
              check: 'the frame of the board is centred in its pane',
              before: round(before),
              after: round(after),
            },
          ]),
    ];
  }
  const failures = [];
  const gutterEdge = measured.left + measured.gutter;
  if (Math.abs(measured.title - gutterEdge) > tolerance) {
    failures.push({
      scene,
      width,
      check: "the title's left edge is the column's left edge",
      title: round(measured.title),
      column: round(gutterEdge),
    });
  }
  if (Math.abs(measured.gutter - PAGE_COLUMN_GUTTER_PX) > tolerance) {
    failures.push({
      scene,
      width,
      check: `the column gutter is ${PAGE_COLUMN_GUTTER_PX} pixels`,
      gutter: round(measured.gutter),
    });
  }
  if (measured.width > PAGE_COLUMN_FRAME_PX + tolerance) {
    failures.push({
      scene,
      width,
      check: `a reading column is at most ${PAGE_COLUMN_FRAME_PX} pixels`,
      columnWidth: round(measured.width),
    });
  }
  if (!isCentred) {
    failures.push({
      scene,
      width,
      check: 'a reading column is centred in its pane',
      before: round(before),
      after: round(after),
    });
  }
  return failures;
};

export const runPageColumn = async ({ send, only, measure, open, run }) => {
  for (const { scene, kind } of only === undefined || only === 'page-column'
    ? PAGE_COLUMN_SCENES
    : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of PAGE_COLUMN_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: PAGE_COLUMN_READY });
          const measured = await run(send, pageColumnProbe, null);
          failures.push(...pageColumnFailures({ scene, width, kind, measured }));
        }
        console.log(
          `${scene}: ${PAGE_COLUMN_WIDTHS.length} widths, ${failures.length} column drifts`,
        );
        return { failures, wraps: 0 };
      },
    });
  }
};
