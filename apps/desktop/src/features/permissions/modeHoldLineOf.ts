import { heldModeOf, type AutoLevel } from '@goodboy/core/auto';
import type { ModeHold } from '../../shared/hooks/useModeHold';
import { pickerModeOf, modeCopyOf, type PickerMode } from '../../shared/copy/modeCopy';

type Params = {
  readonly level: AutoLevel;
  readonly hold: ModeHold;
};

const EFFECT: Readonly<Record<PickerMode, string>> = {
  plan: 'this run changes nothing',
  default: 'this run asks before edits and commands',
  acceptEdits: 'this run asks before commands and new agents',
  bypassPermissions: 'this run never asks',
};

export const modeHoldLineOf = ({ level, hold }: Params): string | null => {
  const held = heldModeOf({ level, chosen: hold.chosen });
  if (held === null) {
    return null;
  }
  const { label } = modeCopyOf({ mode: held });
  const source = hold.isFromRules ? `Rules say ${label}` : `This session is set to ${label}`;
  return `${source}, so ${EFFECT[pickerModeOf({ mode: held })]}.`;
};
