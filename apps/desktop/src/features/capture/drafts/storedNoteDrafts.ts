import type { WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_PREFIXES } from '../../../shared/lib/storage-keys';
import { storedText } from '../../../shared/lib/storedText';
import type { NoteDraft } from '../../../store/slices/notes/state';

type WorkspaceParams = {
  readonly workspaceId: WorkspaceId;
};

type WindowParams = WorkspaceParams & {
  readonly windowLabel: string;
};

type WriteParams = WindowParams & {
  readonly draft: NoteDraft | null;
};

type RawParams = {
  readonly raw: string;
};

const prefixOf = ({ workspaceId }: WorkspaceParams): string =>
  `${STORAGE_PREFIXES.noteDraft}${workspaceId}:`;

const storedDraftOf = ({ raw }: RawParams): NoteDraft | null => {
  if (raw === '') {
    return null;
  }
  try {
    const value: unknown = JSON.parse(raw);
    if (!isRecord(value) || typeof value['text'] !== 'string' || value['text'] === '') {
      return null;
    }
    const savedAt = value['savedAt'];
    return { text: value['text'], savedAt: typeof savedAt === 'number' ? savedAt : 0 };
  } catch {
    return null;
  }
};

export const storedNoteDrafts = {
  read: ({ workspaceId, windowLabel }: WindowParams): NoteDraft | null =>
    storedDraftOf({ raw: storedText.read({ key: `${prefixOf({ workspaceId })}${windowLabel}` }) }),
  write: ({ workspaceId, windowLabel, draft }: WriteParams): void =>
    storedText.write({
      key: `${prefixOf({ workspaceId })}${windowLabel}`,
      text: draft === null || draft.text === '' ? '' : JSON.stringify(draft),
    }),
  windows: ({ workspaceId }: WorkspaceParams): ReadonlyArray<string> => {
    const prefix = prefixOf({ workspaceId });
    return Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index))
      .filter((key): key is string => key?.startsWith(prefix) === true)
      .map((key) => key.slice(prefix.length));
  },
};
