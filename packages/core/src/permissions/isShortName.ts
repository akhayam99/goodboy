type Params = {
  readonly name: string;
};

const SHORT_NAME = /~\d/;

export const isShortName = ({ name }: Params): boolean => SHORT_NAME.test(name);
