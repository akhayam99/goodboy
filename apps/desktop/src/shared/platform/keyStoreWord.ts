import { isWindows } from './isWindows';

type Params = {
  readonly article: 'your' | 'the';
};

export const keyStoreWord = ({ article }: Params): string =>
  isWindows() ? 'Windows Credential Manager' : `${article} keychain`;
