import type { HandleTable } from '@goodboy/core/voice';
import type { RawArgs } from '../../commands/rawArgs';
import type { ResolvedValue } from '../../commands/resolvedArgs';

type Params = {
  readonly args: RawArgs;
  readonly name: string;
  readonly handles: HandleTable<ResolvedValue>;
  readonly kind: string;
};

export const handleValueOf = ({ args, name, handles, kind }: Params): ResolvedValue | null => {
  const raw = args[name];
  if (typeof raw !== 'object' || !('handle' in raw)) {
    return null;
  }
  const entry = handles.entryOf({ handle: raw.handle });
  return entry !== null && entry.kind === kind ? entry.value : null;
};
