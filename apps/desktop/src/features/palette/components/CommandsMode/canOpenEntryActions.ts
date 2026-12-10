import type { PaletteEntry } from '../../types';
import type { CommandsLevel } from './CommandsLevel';

type Params = {
  readonly level: CommandsLevel | null;
  readonly entry: PaletteEntry;
  readonly input: HTMLInputElement;
};

export const canOpenEntryActions = ({ level, entry, input }: Params): boolean => {
  const isCaretAtEnd =
    input.selectionStart === input.value.length && input.selectionEnd === input.value.length;
  if (level !== null || !isCaretAtEnd) {
    return false;
  }
  return entry.level !== undefined || (entry.target !== undefined && entry.kind !== 'verb');
};
