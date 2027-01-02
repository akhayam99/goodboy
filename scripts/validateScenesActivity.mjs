import { timeCellFailures, unmeasuredFailures } from './validateScenesBrowser.mjs';

export const ACTIVITY_SCENES = ['activity-log', 'activity-kinds-light'];
export const ACTIVITY_READY = '[data-activity-list] [data-work-entry]';
export const ACTIVITY_ZOOMS = [1, 1.1];
export const ACTIVITY_WIDTHS = [1440, 1200, 1024, 880, 760];
export const ACTIVITY_STILL_PX = 1;
export const ACTIVITY_RAIL_PX = 1;
const SETTLE_MS = 350;

export const activityProbe = async ({ watchMs }) => {
  const ROWS =
    '[data-activity-list] > [data-work-entry], [data-activity-list] > [data-activity-fact]';
  const rows = () => [...document.querySelectorAll(ROWS)];
  const keyOf = (row) => row.dataset.workEntry ?? row.dataset.activityFact;
  const centreOf = (element) => {
    const box = element.getBoundingClientRect();
    return box.left + box.width / 2;
  };
  const drift = async ({ row, press }) => {
    const top = row.getBoundingClientRect().top;
    press();
    let widest = 0;
    const start = performance.now();
    while (performance.now() - start < watchMs) {
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 16));
      widest = Math.max(widest, Math.abs(row.getBoundingClientRect().top - top));
    }
    return widest;
  };
  const marks = rows().map((row) => {
    const mark = row.firstElementChild?.querySelector('svg, [data-ring]') ?? null;
    return { row: keyOf(row), centre: mark === null ? null : centreOf(mark) };
  });
  const opened = [];
  for (const row of rows().filter((entry) => entry.dataset.open === 'false')) {
    const toggle = row.querySelector('button[aria-expanded="false"]');
    if (toggle === null) {
      continue;
    }
    row.scrollIntoView({ block: 'center' });
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 50));
    const opening = await drift({ row, press: () => toggle.click() });
    const isOpen = row.dataset.open === 'true';
    const closing = await drift({ row, press: () => toggle.click() });
    opened.push({ row: keyOf(row), isOpen, opening, closing });
  }
  return { marks, opened };
};

export const activityTimesProbe = () => {
  const cells = [...document.querySelectorAll('[data-activity-list] .tabular-nums')].filter(
    (cell) => cell.children.length === 0 && /\d/.test(cell.textContent ?? ''),
  );
  return {
    measured: cells.length,
    clipped: cells.flatMap((cell) =>
      cell.scrollWidth > cell.clientWidth + 0.5 && cell.clientWidth > 0
        ? [{ row: cell.closest('li')?.textContent?.slice(0, 30) ?? null, text: cell.textContent }]
        : [],
    ),
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const activityFailures = ({ scene, zoom, measured }) => {
  const { marks, opened } = measured;
  const failures = [
    ...unmeasuredFailures({ scene, subject: 'activity marks', count: marks.length }),
    ...unmeasuredFailures({ scene, subject: 'rows that open', count: opened.length }),
  ];
  const bare = marks.filter(({ centre }) => centre === null);
  if (bare.length > 0) {
    failures.push({
      scene,
      zoom,
      check: 'every activity row has a mark on the rail',
      rows: bare.map(({ row }) => row),
    });
  }
  const centres = marks.flatMap(({ centre }) => (centre === null ? [] : [centre]));
  if (Math.max(...centres) - Math.min(...centres) > ACTIVITY_RAIL_PX) {
    failures.push({
      scene,
      zoom,
      check: 'the marks of the activity rail share one line',
      rows: marks.map(({ row, centre }) => `${row}: ${centre === null ? 'none' : round(centre)}`),
    });
  }
  const shut = opened.filter(({ isOpen }) => !isOpen);
  if (shut.length > 0) {
    failures.push({
      scene,
      zoom,
      check: 'a press opens an activity row',
      rows: shut.map(({ row }) => row),
    });
  }
  const moved = opened.filter(
    ({ opening, closing }) => Math.max(opening, closing) > ACTIVITY_STILL_PX,
  );
  if (moved.length > 0) {
    failures.push({
      scene,
      zoom,
      check: 'an activity row stays under the pointer while it opens and closes',
      rows: moved.map(
        ({ row, opening, closing }) => `${row}: ${round(opening)}, ${round(closing)}`,
      ),
    });
  }
  return failures;
};

export const runActivity = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'core' ? ACTIVITY_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const zoom of ACTIVITY_ZOOMS) {
          await open({
            send,
            scene,
            width: ACTIVITY_WIDTHS[0],
            zoom,
            readySelector: ACTIVITY_READY,
          });
          const measured = await run(send, activityProbe, { watchMs: SETTLE_MS });
          failures.push(...activityFailures({ scene, zoom, measured }));
          console.log(
            `${scene} at ${Math.round(zoom * 100)}%: ${measured.marks.length} marks, ${measured.opened.length} rows opened`,
          );
        }
        for (const width of ACTIVITY_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: ACTIVITY_READY });
          const times = await run(send, activityTimesProbe, null);
          failures.push(...timeCellFailures({ scene, width, times }));
        }
        return { failures, wraps: 0 };
      },
    });
  }
};
