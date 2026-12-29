import { isWindows } from '../../platform/isWindows';

type Params = {
  readonly name: string;
};

export const defaultCloneDestination = ({ name }: Params): string =>
  isWindows() ? `~\\Code\\${name}` : `~/Developer/${name}`;
