import type { MailHide, MailMark, MailMessage } from '@goodboy/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { isFromHiddenSender } from '../../view/isFromHiddenSender';
import type { MailEntry } from '../../view/mailEntryTypes';
import type { MailGroup } from '../../view/mailGroupsOf';
import { mailHeldOf, type MailHeld } from '../../view/mailHeldOf';
import { mailOpenedOf } from '../../view/mailOpenedOf';
import { mailPinnedOf } from '../../view/mailPinnedOf';
import { mailRowStateOf } from '../../view/mailRowStateOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';
import type { MailKnownSender } from '../../view/mailViewTypes';
import type { MailOpen } from '../../components/mailOpenTypes';

type Params = {
  readonly groups: ReadonlyArray<MailGroup>;
  readonly hiddenGroups: ReadonlyArray<MailGroup>;
  readonly senders: ReadonlyMap<string, MailKnownSender>;
  readonly hides: ReadonlyArray<MailHide>;
  readonly now: number;
  readonly onSeen: (params: SeenParams) => Promise<void>;
};

type SeenParams = { readonly entry: MailEntry };

type Picked = MailHeld & {
  readonly message: MailMessage;
  readonly isChecking: boolean;
};

type PickParams = {
  readonly held: MailHeld;
  readonly isChecking?: boolean;
};

export type MailSelection = {
  readonly group: MailGroup | null;
  readonly entry: MailEntry | null;
  readonly isChecking: boolean;
  readonly takeAct: () => boolean;
  readonly open: MailOpen;
  readonly close: () => void;
};

const pickedOf = ({ held, isChecking = false }: PickParams): Picked | null => {
  const message = mailOpenedOf({ row: held.entry.row });
  return message === null ? null : { ...held, message, isChecking };
};

type SettleParams = Omit<Params, 'onSeen'> & {
  readonly picked: Picked;
  readonly marks: ReadonlyArray<MailMark>;
};

const settledOf = ({
  picked,
  groups,
  hiddenGroups,
  senders,
  marks,
  hides,
  now,
}: SettleParams): Picked | null => {
  const { message } = picked;
  const held = mailHeldOf({ groups: [...groups, ...hiddenGroups], message });
  const entry = held?.entry ?? picked.entry;
  const shown = mailPinnedOf({ entry, message, senders, now });
  const state = mailRowStateOf({ row: shown.row, marks, now });
  if (held !== null) {
    if (shown !== entry && state !== 'open') {
      return pickedOf({ held });
    }
    const isSame = held.group === picked.group && held.entry === picked.entry;
    return isSame ? picked : { ...picked, ...held };
  }
  if (state === 'open' && !isFromHiddenSender({ message, hides })) {
    return null;
  }
  const group = groups.find(({ key }) => key === picked.group.key);
  const index = Math.min(picked.index, (group?.entries.length ?? 0) - 1);
  const next = group?.entries[index];
  return group === undefined || next === undefined
    ? null
    : pickedOf({ held: { group, entry: next, index } });
};

export const useMailSelection = ({
  groups,
  hiddenGroups,
  senders,
  hides,
  now,
  onSeen,
}: Params): MailSelection => {
  const marks = useAppStore((state) => state.mailMarks);
  const [stored, setStored] = useState<Picked | null>(null);
  const hasAct = useRef(false);
  const takeAct = useCallback(() => {
    const isActing = hasAct.current;
    hasAct.current = false;
    return isActing;
  }, []);
  const picked =
    stored === null
      ? null
      : settledOf({ picked: stored, groups, hiddenGroups, senders, marks, hides, now });
  if (picked !== stored) {
    setStored(picked);
  }

  const shown =
    picked === null
      ? null
      : mailPinnedOf({ entry: picked.entry, message: picked.message, senders, now });
  const shownKey = picked === null ? null : mailUidKeyOf({ message: picked.message });
  const latest = useRef(shown);
  latest.current = shown;

  useEffect(() => {
    if (shownKey !== null && latest.current !== null) {
      void onSeen({ entry: latest.current });
    }
  }, [shownKey, onSeen]);

  const open: MailOpen = ({ entry: next, isChecking = false, isActing = false }) => {
    const group = [...groups, ...hiddenGroups].find(({ entries }) =>
      entries.some(({ key }) => key === next.key),
    );
    const index = group?.entries.findIndex(({ key }) => key === next.key) ?? -1;
    const entry = group?.entries[index];
    if (group === undefined || entry === undefined) {
      return;
    }
    hasAct.current = isActing;
    const isOnScreen = picked !== null && next !== entry && picked.entry === entry;
    setStored(
      isOnScreen
        ? { ...picked, isChecking }
        : pickedOf({ held: { group, entry, index }, isChecking }),
    );
  };

  return {
    group: picked?.group ?? null,
    entry: shown,
    isChecking: picked?.isChecking === true,
    takeAct,
    open,
    close: () => setStored(null),
  };
};
