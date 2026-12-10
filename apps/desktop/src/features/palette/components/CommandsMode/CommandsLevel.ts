import type { ObjectTarget, ResolvedAction } from '../../../actions/types';
import type { PaletteStep } from '../../types';

export type CommandsLevel = {
  readonly target: ObjectTarget | null;
  readonly title: string;
  readonly key: string;
  readonly choicesOf: ResolvedAction | null;
  readonly step: PaletteStep | null;
};
