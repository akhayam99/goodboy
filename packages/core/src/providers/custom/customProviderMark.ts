type Params = {
  readonly name: string;
};

export const customProviderMark = ({ name }: Params): string => {
  const initial = Array.from(name.trim())[0];
  return initial === undefined ? '?' : initial.toUpperCase();
};
