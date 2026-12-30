import type { MoveCommand } from '../types';
import { shellWord } from '../../../shared/utils/shellWord';

type Params = {
  readonly base: string;
  readonly manager: string;
  readonly target: string;
  readonly cwd: string;
};

export const testCommandOf = ({ base, manager, target, cwd }: Params): MoveCommand => ({
  text: `${base}${manager === 'npm' ? ' --' : ''} ${shellWord({ text: target.trim() })}`,
  cwd,
  mode: 'type',
  scriptId: null,
});
