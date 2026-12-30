type Params = {
  readonly root: HTMLElement;
  readonly offset: number;
};

type TextPosition = {
  readonly node: Node;
  readonly offset: number;
};

export const textPositionOf = ({ root, offset }: Params): TextPosition => {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let left = offset;
  let last: Node | null = null;
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const length = node.textContent?.length ?? 0;
    if (left <= length) {
      return { node, offset: left };
    }
    left -= length;
    last = node;
  }
  return last === null
    ? { node: root, offset: 0 }
    : { node: last, offset: last.textContent?.length ?? 0 };
};
