import { isWindows } from '../../platform/isWindows';

type Params = {
  readonly place: string;
};

export const accessRefusedLineOf = ({ place }: Params): string =>
  isWindows()
    ? `Access to ${place} was turned down.`
    : `Access to ${place} was turned down in macOS.`;
