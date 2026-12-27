import { summaryItems } from './summaryItems';

const LINE_MARK = /^[-*+][ \t]+/;

type Params = {
  readonly item: string;
  readonly leftOut: ReadonlyArray<string>;
};

export const isItemLeftOut = ({ item, leftOut }: Params): boolean => {
  const [head = ''] = item.split('\n');
  const first = head.trim();
  if (first === '') {
    return false;
  }
  return leftOut.some((line) => {
    const text = line.trim();
    return text.replace(LINE_MARK, '') === first || summaryItems({ body: text }).includes(first);
  });
};
