type Params = {
  readonly noun: string;
  readonly number: string | null;
};

export const addressLabelOf = ({ noun, number }: Params): string =>
  number === null ? noun : `${noun} ${number}`;
