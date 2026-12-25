type Params = {
  readonly text: string;
};

export const lowerFirst = ({ text }: Params): string =>
  `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
