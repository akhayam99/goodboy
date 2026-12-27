export const RUN_GRAPH_SCENES = [
  'run-graph-old',
  'run-graph',
  'run-graph-long',
  'run-agents-running',
  'run-agents-forty',
];
export const RUN_GRAPH_WIDTHS = [1440, 1000];
export const RUN_GRAPH_READY = '[data-run-graph] [data-work-mark]';
export const RUN_GRAPH_TOLERANCE_PX = 1;

export const runGraphProbe = () => {
  const graph = document.querySelector('[data-run-graph]');
  const title = document.querySelector('[data-page-header] h1, h1');
  if (graph === null || title === null) {
    return null;
  }
  const box = graph.getBoundingClientRect();
  const centerOf = (node) => {
    const at = node.getBoundingClientRect();
    return at.left + at.width / 2;
  };
  const entries = [...graph.querySelectorAll('[data-work-entry]')];
  const marks = entries.flatMap((entry) => {
    const mark = entry.querySelector('[data-work-mark] > *');
    return mark === null
      ? []
      : [{ id: entry.getAttribute('data-work-entry') ?? '', center: centerOf(mark) }];
  });
  const rows = [...graph.querySelectorAll('[data-run-head]')].map(
    (row) => row.getBoundingClientRect().right,
  );
  return {
    title: title.getBoundingClientRect().left,
    left: box.left,
    right: box.right,
    width: box.width,
    line: entries[0] === undefined ? null : entries[0].getBoundingClientRect().left + 14,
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
  const off = measured.marks.filter(({ center }) => Math.abs(center - measured.line) > tolerance);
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
