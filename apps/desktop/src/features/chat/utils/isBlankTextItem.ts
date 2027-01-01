import { isAssistantTextBlank } from './isAssistantTextBlank';

type TextItem = {
  readonly text: string;
};

type Params = {
  readonly item: TextItem;
};

const blankByItem = new WeakMap<TextItem, boolean>();

export const isBlankTextItem = ({ item }: Params): boolean => {
  const wasBlank = blankByItem.get(item);
  if (wasBlank !== undefined) {
    return wasBlank;
  }
  const isBlank = isAssistantTextBlank({ text: item.text });
  blankByItem.set(item, isBlank);
  return isBlank;
};
