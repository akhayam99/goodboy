type Params = {
  readonly section: HTMLElement | null;
};

const HEADER_SELECTOR = '[data-slot="diff-file-header"]';
const LINE_SELECTOR = '[data-line^="new:"]';

export const lineInViewOf = ({ section }: Params): number | null => {
  if (section === null) {
    return null;
  }
  const edge = section.querySelector(HEADER_SELECTOR)?.getBoundingClientRect().bottom ?? 0;
  const shown = [...section.querySelectorAll<HTMLElement>(LINE_SELECTOR)].find(
    (line) => line.getBoundingClientRect().bottom > edge,
  );
  const line = Number(shown?.dataset.line?.slice('new:'.length));
  return Number.isInteger(line) && line > 0 ? line : null;
};
