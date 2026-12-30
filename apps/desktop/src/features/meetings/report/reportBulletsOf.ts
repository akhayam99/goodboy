type Params = {
  readonly items: ReadonlyArray<string>;
};

export const reportBulletsOf = ({ items }: Params): string =>
  items.map((item) => `- ${item}`).join('\n');
