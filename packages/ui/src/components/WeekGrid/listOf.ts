type Params = {
  readonly items: ReadonlyArray<string>;
};

const LIST = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' });

export const listOf = ({ items }: Params): string => LIST.format(items);
