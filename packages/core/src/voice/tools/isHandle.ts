const HANDLE_PATTERN = /^[a-z]{1,3}[0-9]{1,3}$/;

type Params = {
  readonly value: string;
};

export const isHandle = ({ value }: Params): boolean => HANDLE_PATTERN.test(value);
