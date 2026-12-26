type Params = {
  readonly element: Element;
  readonly start: number;
  readonly end: number;
};

type Place = {
  readonly node: Text;
  readonly offset: number;
};

export const rangeInElement = ({ element, start, end }: Params): Range | null => {
  const walker = element.ownerDocument.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let passed = 0;
  let from: Place | null = null;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!(node instanceof Text)) {
      continue;
    }
    const next = passed + node.data.length;
    if (from === null && start < next) {
      from = { node, offset: start - passed };
    }
    if (from !== null && end <= next) {
      const range = element.ownerDocument.createRange();
      range.setStart(from.node, from.offset);
      range.setEnd(node, end - passed);
      return range;
    }
    passed = next;
  }
  return null;
};
