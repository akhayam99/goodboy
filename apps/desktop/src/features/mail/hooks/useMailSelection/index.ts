import { useCallback, useRef, useState } from 'react';
import type { MailEntry, MailGroupKey } from '../../view/mailEntryTypes';
import type { MailGroup } from '../../view/mailGroupsOf';
import type { MailOpen } from '../../components/mailOpenTypes';

type Params = {
  readonly groups: ReadonlyArray<MailGroup>;
  readonly onSeen: (params: SeenParams) => Promise<void>;
};

type SeenParams = { readonly entry: MailEntry };

type Picked = {
  readonly key: string;
  readonly group: MailGroupKey;
  readonly index: number;
  readonly isChecking: boolean;
};

export type MailSelection = {
  readonly group: MailGroup | null;
  readonly entry: MailEntry | null;
  readonly isChecking: boolean;
  readonly takeAct: () => boolean;
  readonly open: MailOpen;
  readonly close: () => void;
};

export const useMailSelection = ({ groups, onSeen }: Params): MailSelection => {
  const [picked, setPicked] = useState<Picked | null>(null);
  const hasAct = useRef(false);
  const takeAct = useCallback(() => {
    const isActing = hasAct.current;
    hasAct.current = false;
    return isActing;
  }, []);
  const home = picked === null ? undefined : groups.find(({ key }) => key === picked.group);
  const found = home?.entries.find(({ key }) => key === picked?.key);
  const entry =
    picked === null || home === undefined
      ? null
      : (found ?? home.entries[picked.index] ?? home.entries.at(-1) ?? null);

  const open: MailOpen = ({ entry: next, isChecking = false, isActing = false }) => {
    const group = groups.find(({ entries }) => entries.some(({ key }) => key === next.key));
    if (group === undefined) {
      return;
    }
    hasAct.current = isActing;
    const index = group.entries.findIndex(({ key }) => key === next.key);
    setPicked({ key: next.key, group: group.key, index, isChecking });
    void onSeen({ entry: next });
  };

  return {
    group: entry === null || home === undefined ? null : home,
    entry,
    isChecking: found !== undefined && picked?.isChecking === true,
    takeAct,
    open,
    close: () => setPicked(null),
  };
};
