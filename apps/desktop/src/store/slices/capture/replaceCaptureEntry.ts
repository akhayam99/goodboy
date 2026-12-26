import type { ReminderEntry, ReminderId, WorkspaceId } from '@goodboy/types';
import { announceCaptureChange } from './announceCaptureChange';
import type { CapturePatch, SetFn } from './types';
import { sortCaptureEntries } from './sortCaptureEntries';

type Params = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
  readonly patch: CapturePatch;
};

type PatchesParams = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly patches: ReadonlyMap<ReminderId, CapturePatch>;
};

type PutParams = {
  readonly set: SetFn;
  readonly entry: ReminderEntry;
};

type RemoveParams = {
  readonly set: SetFn;
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
};

type MatchParams = {
  readonly entry: ReminderEntry;
  readonly workspaceId: WorkspaceId;
  readonly entryId: ReminderId;
};

const isSameLine = ({ entry, workspaceId, entryId }: MatchParams): boolean =>
  entry.id === entryId && entry.workspaceId === workspaceId;

export const replaceCaptureEntry = ({ set, workspaceId, entryId, patch }: Params): void => {
  set((state) => ({
    captureEntries: sortCaptureEntries({
      entries: state.captureEntries.map((entry) =>
        isSameLine({ entry, workspaceId, entryId }) ? { ...entry, ...patch } : entry,
      ),
    }),
  }));
  announceCaptureChange({ workspaceId });
};

export const replaceCaptureEntries = ({ set, workspaceId, patches }: PatchesParams): void => {
  set((state) => ({
    captureEntries: sortCaptureEntries({
      entries: state.captureEntries.map((entry) => {
        const patch = entry.workspaceId === workspaceId ? patches.get(entry.id) : undefined;
        return patch === undefined ? entry : { ...entry, ...patch };
      }),
    }),
  }));
  announceCaptureChange({ workspaceId });
};

export const putCaptureEntry = ({ set, entry }: PutParams): void => {
  set((state) => ({
    captureEntries: sortCaptureEntries({
      entries: [...state.captureEntries.filter((candidate) => candidate.id !== entry.id), entry],
    }),
  }));
  announceCaptureChange({ workspaceId: entry.workspaceId });
};

export const removeCaptureEntry = ({ set, workspaceId, entryId }: RemoveParams): void => {
  set((state) => ({
    captureEntries: state.captureEntries.filter(
      (entry) => !isSameLine({ entry, workspaceId, entryId }),
    ),
  }));
  announceCaptureChange({ workspaceId });
};
