const FIRST_OF_A_PATH = /^(?:~\/|\\\\|[A-Za-z]:[\\/])/;
const ONLY_A_PATH = /^\/[^\s/]*\/\S*$/;
const HOME_INSIDE = /\/Users\/|\/home\/|\\Users\\/;

type Params = {
  readonly text: string;
};

export const isRefusedPath = ({ text }: Params): boolean =>
  FIRST_OF_A_PATH.test(text) || ONLY_A_PATH.test(text) || HOME_INSIDE.test(text);
