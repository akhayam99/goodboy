export const ROW_ALIGN_SCENES = ['u33-overview-needs-you'];
export const ROW_ALIGN_WIDTH = 1024;
export const ROW_ALIGN_READY = '[data-needs-you-item]';
export const ROW_ALIGN_TOLERANCE_PX = 1;

export const rowAlignProbe = () => {
  const card = document.querySelector('[data-needs-you-rows]');
  const frame = document.querySelector('[data-shot]');
  const boxOf = (element) => {
    const box = element.getBoundingClientRect();
    return { left: box.left, right: box.right, bottom: box.bottom };
  };
  return {
    card: card === null ? null : boxOf(card),
    frame: frame === null ? null : boxOf(frame),
    rows: [...(card?.querySelectorAll('[data-needs-you-item]') ?? [])].map((row) => ({
      label: (row.textContent ?? '').trim().slice(0, 28),
      ...boxOf(row),
      reach: [...row.querySelectorAll('button, [data-decision-command]')].reduce(
        (widest, part) => Math.max(widest, part.getBoundingClientRect().right),
        0,
      ),
    })),
  };
};

const round = (value) => Math.round(value * 10) / 10;

const spreadOf = (values) => Math.max(...values) - Math.min(...values);

export const rowAlignFailures = ({
  scene,
  width,
  measured,
  tolerance = ROW_ALIGN_TOLERANCE_PX,
}) => {
  const { card, frame, rows } = measured;
  if (card === null || rows.length < 2) {
    return [{ scene, width, check: 'no two rows of Needs you to compare' }];
  }
  const failures = [];
  for (const side of ['left', 'right']) {
    const edges = rows.map((row) => row[side]);
    if (spreadOf(edges) > tolerance) {
      failures.push({
        scene,
        width,
        check: `the rows of Needs you share one ${side} edge`,
        rows: rows.map(({ label }, index) => `${label}: ${round(edges[index])}`),
      });
    }
  }
  const before = rows[0].left - card.left;
  const after = card.right - rows[0].right;
  if (Math.abs(before - after) > tolerance) {
    failures.push({
      scene,
      width,
      check: 'the card of Needs you keeps one inset on both sides',
      before: round(before),
      after: round(after),
    });
  }
  const over = rows.filter(({ reach, right }) => reach > right + tolerance);
  if (over.length > 0) {
    failures.push({
      scene,
      width,
      check: 'nothing in a row of Needs you passes its right edge',
      rows: over.map(({ label, reach }) => `${label}: ${round(reach)}`),
    });
  }
  const last = rows.at(-1);
  if (frame === null || last.bottom > frame.bottom + tolerance) {
    failures.push({
      scene,
      width,
      check: 'the frame holds the last row of Needs you',
      frame: frame === null ? null : round(frame.bottom),
      row: round(last.bottom),
    });
  }
  return failures;
};

export const runRowAlign = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'row-align' ? ROW_ALIGN_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        await open({
          send,
          scene,
          width: ROW_ALIGN_WIDTH,
          zoom: 1,
          readySelector: ROW_ALIGN_READY,
        });
        const measured = await run(send, rowAlignProbe, null);
        const failures = rowAlignFailures({ scene, width: ROW_ALIGN_WIDTH, measured });
        console.log(`${scene}: ${measured.rows.length} rows, ${failures.length} misalignments`);
        return { failures, wraps: 0 };
      },
    });
  }
};
