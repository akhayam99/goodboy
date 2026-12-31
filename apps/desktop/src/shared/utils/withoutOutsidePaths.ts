import { OUTSIDE_PATH } from './OUTSIDE_PATH';

type Params = { readonly text: string };

const LEFT_OUT = '(a path left out)';

export const withoutOutsidePaths = ({ text }: Params): string =>
  text.replace(OUTSIDE_PATH, LEFT_OUT);
