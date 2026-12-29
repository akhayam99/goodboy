import { cdCommand } from '../../shared/utils/cdCommand';
import { commandThen } from '../../shared/utils/commandThen';
import { typedCommandOf } from './typedCommandOf';

type Params = {
  readonly text: string;
  readonly cwd: string;
};

export const promptTextOf = ({ text, cwd }: Params): string =>
  commandThen({ first: cdCommand({ path: cwd }), next: typedCommandOf({ text }) });
