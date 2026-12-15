type Params = {
  readonly title: string;
  readonly word: string;
};

type KeyParams = {
  readonly text: string;
};

const keyOf = ({ text }: KeyParams): string => text.trim().toLowerCase();

export const isTitleRepeated = ({ title, word }: Params): boolean =>
  keyOf({ text: title }) === keyOf({ text: word });
