import type { MailHideKind } from '@goodboy/types';
import { useMemo } from 'react';
import { tomorrowAtNine } from '../../../../shared/later/tomorrowAtNine';
import { useAppStore } from '../../../../store';
import type { MailEntry } from '../../view/mailEntryTypes';
import { mailMarkAtOf } from '../../view/mailMarkAtOf';

type EntryParams = { readonly entry: MailEntry };

type EntriesParams = { readonly entries: ReadonlyArray<MailEntry> };

type HideParams = {
  readonly kind: MailHideKind;
  readonly value: string;
};

type SenderParams = { readonly address: string };

export type MailActions = {
  readonly done: (params: EntryParams) => Promise<boolean>;
  readonly later: (params: EntryParams) => Promise<void>;
  readonly clear: (params: EntriesParams) => Promise<void>;
  readonly seen: (params: EntryParams) => Promise<void>;
  readonly hideSender: (params: SenderParams) => Promise<void>;
  readonly hide: (params: HideParams) => Promise<void>;
  readonly show: (params: HideParams) => Promise<void>;
};

export const useMailActions = (): MailActions =>
  useMemo<MailActions>(() => {
    const store = () => useAppStore.getState();
    const done = async ({ entry }: EntryParams): Promise<boolean> => {
      const { hash, row } = entry;
      const result = await store().markMailRow({
        kind: 'done',
        rowHash: hash,
        lastMailAt: mailMarkAtOf({ row }),
      });
      if (!result.isOk) {
        return false;
      }
      store().undoable({
        message: 'Done.',
        undo: async () => (await store().undoMailMark({ rowHash: hash, kind: 'done' })).isOk,
      });
      return true;
    };
    const later = async ({ entry }: EntryParams): Promise<void> => {
      const { hash, row } = entry;
      const result = await store().markMailRow({
        kind: 'later',
        rowHash: hash,
        lastMailAt: mailMarkAtOf({ row }),
        until: tomorrowAtNine({ now: Date.now() }),
      });
      if (!result.isOk) {
        return;
      }
      store().undoable({
        message: 'Back tomorrow at 9:00.',
        undo: async () => (await store().undoMailMark({ rowHash: hash, kind: 'later' })).isOk,
      });
    };
    const clear = async ({ entries }: EntriesParams): Promise<void> => {
      const cleared: Array<string> = [];
      for (const { hash, row } of entries) {
        const result = await store().markMailRow({
          kind: 'done',
          rowHash: hash,
          lastMailAt: mailMarkAtOf({ row }),
        });
        if (result.isOk) {
          cleared.push(hash);
        }
      }
      if (cleared.length === 0) {
        return;
      }
      store().undoable({
        message: 'All cleared.',
        undo: async () => {
          const undone = await Promise.all(
            cleared.map((rowHash) => store().undoMailMark({ rowHash, kind: 'done' })),
          );
          return undone.every((result) => result.isOk);
        },
      });
    };
    const seen = async ({ entry }: EntryParams): Promise<void> => {
      if (!entry.row.isUnread) {
        return;
      }
      await store().markMailRow({
        kind: 'seen',
        rowHash: entry.hash,
        lastMailAt: mailMarkAtOf({ row: entry.row }),
      });
    };
    const hide = async ({ kind, value }: HideParams): Promise<void> => {
      await store().hideMail({ kind, value });
    };
    const show = async ({ kind, value }: HideParams): Promise<void> => {
      await store().unhideMail({ kind, value });
    };
    const hideSender = async ({ address }: SenderParams): Promise<void> => {
      const result = await store().hideMail({ kind: 'sender', value: address });
      if (!result.isOk) {
        return;
      }
      store().undoable({
        message: 'Sender hidden.',
        undo: async () => (await store().unhideMail({ kind: 'sender', value: address })).isOk,
      });
    };
    return { done, later, clear, seen, hideSender, hide, show };
  }, []);
