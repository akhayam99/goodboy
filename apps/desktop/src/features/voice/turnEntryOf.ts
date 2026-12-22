import type { VoiceTurnEntry } from '../../store/slices/voice/state';

type Required = Pick<
  VoiceTurnEntry,
  'id' | 'said' | 'source' | 'outcome' | 'status' | 'steps' | 'createdAt'
>;

type Params = Required & Partial<Omit<VoiceTurnEntry, keyof Required>>;

export const turnEntryOf = ({
  threadId = null,
  workspaceId = null,
  origin = 'user',
  languages = [],
  place = { label: '', refs: [] },
  isTainted = false,
  items = [],
  ...rest
}: Params): VoiceTurnEntry => ({
  ...rest,
  threadId,
  workspaceId,
  origin,
  languages,
  place,
  isTainted,
  items,
});
