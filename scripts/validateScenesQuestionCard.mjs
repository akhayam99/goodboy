export const QUESTION_CARD_SCENES = [
  'u31-question-card',
  'run-box-limit',
  'u27-breadcrumbs-after-agent-light',
];
export const QUESTION_CARD_WIDTHS = [960, 1440];
export const QUESTION_CARD_READY = '[data-plain-question], [data-decision]';
export const QUESTION_CARD_EDGE_PX = 1;
export const QUESTION_CARD_ROW_BLEED_PX = 12;

export const questionCardProbe = ({ rowBleed }) => {
  const isEmptyBox = (element) =>
    element.textContent.trim() === '' &&
    element.querySelector('svg, img, button, input, textarea, [role]') === null;
  const isShown = (element) => element.getBoundingClientRect().height > 0;
  const cards = [...document.querySelectorAll('[data-plain-question], [data-decision]')];
  return cards.filter(isShown).map((card) => {
    const box = card.getBoundingClientRect();
    const style = getComputedStyle(card);
    const title =
      card.querySelector('h2, h3, h4') ??
      [...card.querySelectorAll('p')].find(
        (line) => line.textContent === card.getAttribute('aria-label'),
      ) ??
      null;
    const titleBox = title?.getBoundingClientRect() ?? null;
    const answers = [...card.querySelectorAll('[data-answer], [role="radio"], [role="option"]')];
    const inner = {
      left: box.left + parseFloat(style.borderLeftWidth),
      right: box.right - parseFloat(style.borderRightWidth),
    };
    return {
      name: card.dataset.plainQuestion ?? card.dataset.decision ?? '',
      titleInset: titleBox === null ? null : titleBox.left - inner.left,
      padding: parseFloat(style.paddingLeft),
      endInset:
        titleBox === null
          ? null
          : inner.right -
            Math.max(
              ...[...card.querySelectorAll('button, [data-composer-surface]')].map(
                (part) => part.getBoundingClientRect().right,
              ),
            ),
      bleed: parseFloat(style.paddingRight) > 0 ? 0 : rowBleed,
      answers: answers.length,
      emptyBoxes: [...card.querySelectorAll('*')]
        .filter((element) => {
          const own = element.getBoundingClientRect();
          return (
            titleBox !== null &&
            !element.contains(title) &&
            !title.contains(element) &&
            isEmptyBox(element) &&
            own.height > 4 &&
            own.width > box.width / 2 &&
            own.bottom <= titleBox.top + 0.5
          );
        })
        .map((element) => element.tagName.toLowerCase()),
      overflow: [...card.querySelectorAll('*')].filter(
        (element) =>
          element.getBoundingClientRect().right >
          box.right + (parseFloat(style.paddingRight) > 0 ? 0 : rowBleed) + 0.5,
      ).length,
    };
  });
};

const round = (value) => Math.round(value * 10) / 10;

export const questionCardFailures = ({ scene, width, measured }) => {
  if (measured.length === 0) {
    return [{ scene, width, check: 'the scene shows question cards' }];
  }
  return measured.flatMap((card) => {
    const at = { scene, width, card: card.name };
    if (card.titleInset === null) {
      return [{ ...at, check: 'a question card shows its question' }];
    }
    return [
      ...(Math.abs(card.titleInset - card.padding) > QUESTION_CARD_EDGE_PX
        ? [
            {
              ...at,
              check: 'the question starts at the padding of the card',
              start: round(card.titleInset),
              padding: round(card.padding),
            },
          ]
        : []),
      ...(card.endInset < -QUESTION_CARD_EDGE_PX - card.bleed
        ? [
            {
              ...at,
              check: 'the answers stay inside the right edge of the card',
              end: round(card.endInset),
            },
          ]
        : []),
      ...(card.answers === 0 ? [{ ...at, check: 'a question card shows an answer' }] : []),
      ...(card.emptyBoxes.length > 0
        ? [{ ...at, check: 'no empty box above the question', boxes: card.emptyBoxes }]
        : []),
      ...(card.overflow > 0
        ? [{ ...at, check: 'nothing leaves the card on the right', count: card.overflow }]
        : []),
    ];
  });
};

export const runQuestionCard = async ({ send, only, measure, open, run }) => {
  for (const scene of only === undefined || only === 'question-card' ? QUESTION_CARD_SCENES : []) {
    await measure({
      scene,
      task: async () => {
        const failures = [];
        for (const width of QUESTION_CARD_WIDTHS) {
          await open({ send, scene, width, zoom: 1, readySelector: QUESTION_CARD_READY });
          const measured = await run(send, questionCardProbe, {
            rowBleed: QUESTION_CARD_ROW_BLEED_PX,
          });
          if (process.argv.includes('--verbose')) {
            console.log(JSON.stringify({ scene, width, measured }));
          }
          failures.push(...questionCardFailures({ scene, width, measured }));
        }
        console.log(
          `${scene}: ${QUESTION_CARD_WIDTHS.length} widths, ${failures.length} card drifts`,
        );
        return { failures, wraps: 0 };
      },
    });
  }
};
