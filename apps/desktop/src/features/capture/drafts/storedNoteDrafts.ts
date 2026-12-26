import type { WorkspaceId } from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { STORAGE_PREFIXES } from '../../../shared/lib/storage-keys';
import { storedText } from '../../../shared/lib/storedText';
import { NO_NOTE_CHOICE, type NoteChoice } from '../noteChoice';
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

type ValueParams = {
  readonly value: unknown;
};

const numberOrNull = ({ value }: ValueParams): number | null =>
  typeof value === 'number' ? value : null;

const storedChoiceOf = ({ value }: ValueParams): NoteChoice =>
  isRecord(value)
    ? {
        day: numberOrNull({ value: value['day'] }),
        minutes: numberOrNull({ value: value['minutes'] }),
        isRepeatOff: value['isRepeatOff'] === true,
        isOff: value['isOff'] === true,
      }
    : NO_NOTE_CHOICE;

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
    return {
      text: value['text'],
      choice: storedChoiceOf({ value: value['choice'] }),
      savedAt: typeof savedAt === 'number' ? savedAt : 0,
    };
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
