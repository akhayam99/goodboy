const HEAD = '[data-slot="page-head"]';
const BACK = '[data-slot="back"]';
const HEAD_END = '[data-slot="page-head-end"]';
const TITLE_ROW = '[data-slot="pane-title-row"]';
const HIDDEN = '.invisible, [inert], [hidden], [aria-hidden="true"]';
const PAGE_WITHOUT_HEAD = '[data-session-head][data-head-nav="page"]';

type NodeParams = {
  readonly node: Element;
};

const isInView = ({ node }: NodeParams): boolean => node.closest(HIDDEN) === null;

type PairParams = {
  readonly first: Element;
  readonly second: Element;
};

const isBefore = ({ first, second }: PairParams): boolean =>
  !second.contains(first) &&
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

const isOneLine = ({ node }: NodeParams): boolean =>
  node.querySelector('br, textarea, [rows]') === null &&
  [node, ...node.querySelectorAll('*')].some((part) => part.classList.contains('truncate'));

const faultsOfHead = ({ node }: NodeParams): ReadonlyArray<string> => {
  const backs = [...node.querySelectorAll(BACK)];
  const buttons = [...node.querySelectorAll('button, a[href]')];
  const titles = [...node.querySelectorAll('h1')].filter((title) => isInView({ node: title }));
  const title = titles[0];
  const count = backs.length === 1 ? [] : [`${backs.length} back buttons in one head`];
  if (title === undefined) {
    return count;
  }
  const others = buttons.filter(
    (button) =>
      !backs.includes(button) &&
      button.closest(HEAD_END) === null &&
      isBefore({ first: button, second: title }),
  );
  return [
    ...count,
    ...(titles.length === 1 ? [] : [`${titles.length} titles in one head`]),
    ...(backs[0] !== undefined && !isBefore({ first: backs[0], second: title })
      ? ['the back button is not above the title']
      : []),
    ...(title.closest(TITLE_ROW)?.querySelector(BACK) == null
      ? []
      : ['the back button is on the line of the title']),
    ...others.map(
      (button) =>
        `a second button left of the title: ${button.getAttribute('aria-label') ?? button.textContent ?? ''}`,
    ),
    ...(isOneLine({ node: title }) ? [] : ['the title can take two lines']),
  ];
};

type Params = {
  readonly root: ParentNode;
};

export const pageHeadFaults = ({ root }: Params): ReadonlyArray<string> => {
  const heads = [...root.querySelectorAll(HEAD)].filter((node) => isInView({ node }));
  const strays = [...root.querySelectorAll(BACK)].filter(
    (node) => isInView({ node }) && node.closest(HEAD) === null,
  );
  const headless = [...root.querySelectorAll(PAGE_WITHOUT_HEAD)].filter(
    (node) => isInView({ node }) && node.querySelector(HEAD) === null,
  );
  return [
    ...heads.flatMap((node) => faultsOfHead({ node })),
    ...strays.map((node) => `a back button outside a page head: ${node.textContent ?? ''}`),
    ...headless.map(() => 'a page below a tab with no page head'),
  ];
};
