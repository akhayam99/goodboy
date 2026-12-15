import type { AnyVoiceCommand } from '../commands/voiceCommand';
import { commandLabelOf } from './commandLabelOf';
import { voiceAreaNameOf } from './voiceAreaNameOf';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly query: string;
};

export type CommandRow = {
  readonly id: string;
  readonly label: string;
  readonly area: string;
};

export const commandRowsOf = ({ commands, query }: Params): ReadonlyArray<CommandRow> => {
  const seen = new Set<string>();
  const needle = query.trim().toLowerCase();
  const rows: CommandRow[] = [];
  for (const command of commands) {
    if (seen.has(command.id)) {
      continue;
    }
    seen.add(command.id);
    const row = {
      id: command.id,
      label: commandLabelOf({ command }),
      area: voiceAreaNameOf({ area: command.area }),
    };
    const haystack = `${row.label} ${row.area}`.toLowerCase();
    if (needle === '' || haystack.includes(needle)) {
      rows.push(row);
    }
  }
  return rows;
};
