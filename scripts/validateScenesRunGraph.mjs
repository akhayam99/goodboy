export const RUN_GRAPH_SCENES = ['run-graph-old', 'run-graph', 'run-graph-long'];
export const RUN_GRAPH_WIDTHS = [1440, 1000];
export const RUN_GRAPH_READY = '[data-run-graph] [data-spine-path]';
export const RUN_GRAPH_TOLERANCE_PX = 1;

export const runGraphProbe = () => {
  const graph = document.querySelector('[data-run-graph]');
  const title = document.querySelector('[data-page-header] h1, h1');
  if (graph === null || title === null) {
    return null;
  }
  const box = graph.getBoundingClientRect();
  const lines = [...graph.querySelectorAll('[data-spine-path="trunk"]')].map((path) => {
    const at = path.getBoundingClientRect();
    return at.left + at.width / 2;
  });
  const marks = [...graph.querySelectorAll('[data-spine-node]')].map((node) => {
    const at = node.getBoundingClientRect();
    const row = node.closest('[data-spine-row]');
    return {
      id: row?.getAttribute('data-spine-row') ?? '',
      center: at.left + at.width / 2,
      isHelper: row !== null && Number.parseFloat(getComputedStyle(row).paddingLeft) > 0,
    };
  });
  const rows = [...graph.querySelectorAll('[data-spine-row]')].map(
    (row) => row.getBoundingClientRect().right,
  );
  return {
    title: title.getBoundingClientRect().left,
    left: box.left,
    right: box.right,
    width: box.width,
    line: lines[0] ?? null,
    marks,
    rowRight: Math.max(...rows),
  };
};

const READING_MAX_PX = 720;
const round = (value) => Math.round(value * 10) / 10;

export const runGraphFailures = ({
  scene,
  width,
  measured,
  tolerance = RUN_GRAPH_TOLERANCE_PX,
}) => {
  if (measured === null || measured.line === null || measured.marks.length === 0) {
    return [{ scene, width, check: 'the agents of a run and their line are on screen' }];
  }
  const failures = [];
  if (Math.abs(measured.title - measured.left) > tolerance) {
    failures.push({
      scene,
      width,
      check: 'the agents start on the left edge of the title',
      title: round(measured.title),
      agents: round(measured.left),
    });
  }
  if (
    measured.width > READING_MAX_PX + tolerance ||
    measured.rowRight - measured.right > tolerance
  ) {
    failures.push({
      scene,
      width,
      check: `the agents keep the ${READING_MAX_PX} pixels of the chat`,
      columnWidth: round(measured.width),
      past: round(measured.rowRight - measured.right),
    });
  }
  const off = measured.marks.filter(
    ({ center, isHelper }) => !isHelper && Math.abs(center - measured.line) > tolerance,
  );
  if (off.length > 0) {
    failures.push({
      scene,
      width,
      check: 'every mark sits on the line',
      marks: off.map(({ id, center }) => `${id}: ${round(center)} vs ${round(measured.line)}`),
    });
  }
  return failures;
};

export const runRunGraph = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'run-graph' ? RUN_GRAPH_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of RUN_GRAPH_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: RUN_GRAPH_READY });
          const measured = await run(send, runGraphProbe, null);
          failures.push(...runGraphFailures({ scene, width, measured }));
        }
        console.log(`${scene}: ${RUN_GRAPH_WIDTHS.length} widths, ${failures.length} drifts`);
        return { failures, wraps: 0 };
      },
    });
  }
};
