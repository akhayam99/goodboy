export const RUN_TAIL_FIT_SCENES = ['run-box-limit'];
export const RUN_TAIL_FIT_WIDTHS = [1024, 1440];
export const RUN_TAIL_FIT_READY = '[data-decision]';
export const RUN_TAIL_FIT_TOLERANCE_PX = 1;

export const runTailFitProbe = () => {
  const card = document.querySelector('[data-decision]');
  const composer = document.querySelector('[data-composer-surface]');
  if (card === null || composer === null) {
    return null;
  }
  const boxOf = (element) => {
    const box = element.getBoundingClientRect();
    return { top: box.top, bottom: box.bottom };
  };
  const clippers = [];
  for (let node = card.parentElement; node !== null; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (overflowX !== 'visible' || overflowY !== 'visible') {
      clippers.push({
        name: (node.getAttribute('class') ?? node.tagName).slice(0, 60),
        ...boxOf(node),
      });
    }
  }
  return {
    card: boxOf(card),
    composer: boxOf(composer),
    title: card.getAttribute('aria-label') ?? '',
    lastBottom: Math.max(...[...card.querySelectorAll('button')].map((part) => boxOf(part).bottom)),
    clippers,
  };
};

const round = (value) => Math.round(value * 10) / 10;

export const runTailFitFailures = ({
  scene,
  width,
  measured,
  tolerance = RUN_TAIL_FIT_TOLERANCE_PX,
}) => {
  if (measured === null) {
    return [{ scene, width, check: 'the end of a stopped run shows its card over the composer' }];
  }
  const { card, composer, clippers, lastBottom, title } = measured;
  const clipped = clippers.filter(
    ({ top, bottom }) => card.bottom > bottom + tolerance || card.top < top - tolerance,
  );
  return [
    ...(/limit|paused|stopped|failed/i.test(title)
      ? []
      : [{ scene, width, check: 'the card says why the run stopped', title }]),
    ...(card.bottom > composer.top + tolerance
      ? [
          {
            scene,
            width,
            check: 'the composer does not cover the card',
            card: round(card.bottom),
            composer: round(composer.top),
          },
        ]
      : []),
    ...clipped.map((clipper) => ({
      scene,
      width,
      check: 'no container clips the card',
      container: clipper.name,
      card: `${round(card.top)} to ${round(card.bottom)}`,
      inside: `${round(clipper.top)} to ${round(clipper.bottom)}`,
    })),
    ...(lastBottom > card.bottom + tolerance
      ? [
          {
            scene,
            width,
            check: 'the card holds its last button',
            button: round(lastBottom),
            card: round(card.bottom),
          },
        ]
      : []),
  ];
};

export const runRunTailFit = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'run-tail' ? RUN_TAIL_FIT_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of RUN_TAIL_FIT_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: RUN_TAIL_FIT_READY });
          const measured = await run(send, runTailFitProbe, null);
          failures.push(...runTailFitFailures({ scene, width, measured }));
        }
        console.log(`${scene}: ${RUN_TAIL_FIT_WIDTHS.length} widths, ${failures.length} misfits`);
        return { failures, wraps: 0 };
      },
    });
  }
};
