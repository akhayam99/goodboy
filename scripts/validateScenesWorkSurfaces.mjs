export const WORK_SURFACE_TOLERANCE_PX = 1;
export const PEN_MIN_WIDTH_PX = 400;
export const SHELL_GUTTER_PX = 12;

export const WORK_SURFACES = [
  {
    scene: 'meeting-transcript',
    kind: 'transcript',
    widths: [1440],
    ready: '[data-meeting-transcript]',
  },
  { scene: 'notes', kind: 'pen', widths: [1280, 1440], ready: '[data-notes-list]' },
  { scene: 'calendar-week-1440', kind: 'week', widths: [1440], ready: '[data-week-block]' },
];

export const workSurfaceProbe = async (kind) => {
  const settleBy = performance.now() + 2000;
  while (performance.now() < settleBy) {
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().iterations !== Infinity,
      );
    if (running.length === 0) {
      break;
    }
    await Promise.race([
      Promise.allSettled(running.map((animation) => animation.finished)),
      new Promise((resolvePromise) => setTimeout(resolvePromise, 200)),
    ]);
  }
  const textLeftOf = (element) => {
    const text = document
      .createTreeWalker(element, NodeFilter.SHOW_TEXT, (node) =>
        node.data.trim() === '' ? NodeFilter.FILTER_SKIP : NodeFilter.FILTER_ACCEPT,
      )
      .nextNode();
    if (text === null) {
      return null;
    }
    const range = document.createRange();
    range.selectNodeContents(text);
    const box = range.getBoundingClientRect();
    return box.width === 0 ? null : box.left;
  };
  const isShown = (element) => {
    const box = element.getBoundingClientRect();
    return box.width > 2 && box.height > 2 && getComputedStyle(element).visibility !== 'hidden';
  };
  const label = (element) => (element.textContent ?? '').trim().slice(0, 28);
  if (kind === 'transcript') {
    return {
      kind,
      lines: [...document.querySelectorAll('[data-transcript-turn]')].flatMap((turn) => {
        const name = turn.querySelector('[data-speaker] button, :scope > span');
        const line = turn.querySelector('ul > li');
        if (name === null || line === null) {
          return [];
        }
        const nameLeft = textLeftOf(name);
        const lineLeft = textLeftOf(line);
        return nameLeft === null || lineLeft === null
          ? []
          : [{ label: label(line), name: nameLeft, text: lineLeft }];
      }),
    };
  }
  if (kind === 'pen') {
    const popover = document.querySelector('[data-notes-list]');
    const surface = popover?.closest('[role="dialog"]') ?? popover;
    if (popover === null || popover === undefined || surface === null || surface === undefined) {
      return null;
    }
    const box = surface.getBoundingClientRect();
    return {
      kind,
      width: box.width,
      left: box.left,
      right: box.right,
      viewport: window.innerWidth,
      clipped: [...popover.querySelectorAll('input, button, span, p, div')]
        .filter(
          (element) =>
            isShown(element) &&
            element.children.length === 0 &&
            (element.textContent ?? '') !== '' &&
            element.scrollWidth > element.clientWidth + 1 &&
            getComputedStyle(element).textOverflow !== 'ellipsis',
        )
        .map(label),
      inputClipped: [...popover.querySelectorAll('input')]
        .filter((input) => input.scrollWidth > input.clientWidth + 1)
        .map((input) => input.placeholder),
    };
  }
  const days = [...document.querySelectorAll('[data-week-day]')].map((day) => {
    const dayBox = day.getBoundingClientRect();
    const blocks = [...day.querySelectorAll('[data-week-block]')].map((block) => {
      const box = block.getBoundingClientRect();
      const inner = block.firstElementChild;
      const times = [...block.querySelectorAll('span.tabular-nums')].filter(
        (time) => time.children.length === 0 && isShown(time),
      );
      return {
        label: label(block),
        top: box.top,
        bottom: box.bottom,
        left: box.left,
        right: box.right,
        isCut: inner !== null && inner.scrollHeight > inner.clientHeight + 1,
        cutTimes: times.filter((time) => time.scrollWidth > time.clientWidth + 1).map(label),
      };
    });
    const chips = [...day.querySelectorAll('[data-week-more]')].map((chip) => {
      const box = chip.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left, right: box.right };
    });
    return {
      label: day.getAttribute('aria-label') ?? '',
      left: dayBox.left,
      right: dayBox.right,
      blocks,
      chips,
    };
  });
  return { kind, days };
};

const round = (value) => Math.round(value * 10) / 10;

const overlaps = (one, other) =>
  one.left < other.right - 0.5 &&
  other.left < one.right - 0.5 &&
  one.top < other.bottom - 0.5 &&
  other.top < one.bottom - 0.5;

export const transcriptFailures = ({
  scene,
  width,
  measured,
  tolerance = WORK_SURFACE_TOLERANCE_PX,
}) => {
  const lines = measured?.lines ?? [];
  if (lines.length === 0) {
    return [{ scene, width, check: 'a transcript with lines is on screen' }];
  }
  const off = lines.filter((line) => Math.abs(line.name - line.text) > tolerance);
  if (off.length === 0) {
    return [];
  }
  return [
    {
      scene,
      width,
      check: 'every speaker name starts on the left edge of its line',
      rows: off.map(({ label, name, text }) => `${label}: ${round(name)} vs ${round(text)}`),
    },
  ];
};

export const penFailures = ({ scene, width, measured }) => {
  if (measured === null || measured === undefined) {
    return [{ scene, width, check: 'the pen capture is open' }];
  }
  const failures = [];
  if (measured.width < PEN_MIN_WIDTH_PX) {
    failures.push({
      scene,
      width,
      check: `the pen capture is at least ${PEN_MIN_WIDTH_PX} pixels wide`,
      popoverWidth: round(measured.width),
    });
  }
  if (
    measured.left < SHELL_GUTTER_PX - 0.5 ||
    measured.right > measured.viewport - SHELL_GUTTER_PX + 0.5
  ) {
    failures.push({
      scene,
      width,
      check: `the pen capture keeps ${SHELL_GUTTER_PX} pixels from the window edge`,
      left: round(measured.left),
      right: round(measured.viewport - measured.right),
    });
  }
  const clipped = [...(measured.clipped ?? []), ...(measured.inputClipped ?? [])];
  if (clipped.length > 0) {
    failures.push({
      scene,
      width,
      check: 'no text of the pen capture is clipped',
      rows: clipped,
    });
  }
  return failures;
};

export const weekFailures = ({ scene, width, measured }) => {
  const days = measured?.days ?? [];
  const blocks = days.flatMap((day) => day.blocks);
  if (blocks.length === 0) {
    return [{ scene, width, check: 'a week with blocks is on screen' }];
  }
  const failures = [];
  const cut = blocks.filter((block) => block.isCut);
  if (cut.length > 0) {
    failures.push({
      scene,
      width,
      check: 'no block cuts its own content at the bottom',
      rows: cut.map(({ label }) => label),
    });
  }
  const times = blocks.flatMap((block) => block.cutTimes.map((time) => `${block.label}: ${time}`));
  if (times.length > 0) {
    failures.push({ scene, width, check: 'a shown time is never clipped', rows: times });
  }
  const strays = days.flatMap((day) =>
    day.chips
      .filter(
        (chip) =>
          chip.left < day.left - 0.5 ||
          chip.right > day.right + 0.5 ||
          day.blocks.some((block) => overlaps(chip, block)) ||
          !day.blocks.some((block) => Math.abs(block.top - chip.top) <= 1),
      )
      .map((chip) => `${day.label}: ${round(chip.top)}`),
  );
  if (strays.length > 0) {
    failures.push({
      scene,
      width,
      check: 'a plus chip sits in its day, beside a block and on its top line',
      rows: strays,
    });
  }
  return failures;
};

export const workSurfaceFailures = ({ scene, width, kind, measured }) => {
  if (kind === 'transcript') {
    return transcriptFailures({ scene, width, measured });
  }
  if (kind === 'pen') {
    return penFailures({ scene, width, measured });
  }
  return weekFailures({ scene, width, measured });
};

export const runWorkSurfaces = async ({ send, only, measure, open, run }) => {
  for (const { scene, kind, widths, ready } of only === undefined || only === 'work-surfaces'
    ? WORK_SURFACES
    : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of widths) {
          await open({ send, scene, width, zoom: 1, readySelector: ready });
          const measured = await run(send, workSurfaceProbe, kind);
          failures.push(...workSurfaceFailures({ scene, width, kind, measured }));
        }
        console.log(`${scene}: ${widths.length} widths, ${failures.length} layout failures`);
        return { failures, wraps: 0 };
      },
    });
  }
};
