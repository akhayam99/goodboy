import { useEffect } from 'react';
import { DrawerBackLink, type DrawerBack } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore, useSlotHistory } from '../../../../store';

import { SlotHistoryPanel } from '../SessionWorkspace/parts/SlotHistoryPanel';
import type { SlotKey as ContextSlotKey } from '@goodboy/core/context';

type Props = {
  readonly sessionId: SessionId;
  readonly slotKey: ContextSlotKey;
  readonly back: DrawerBack | undefined;
  readonly onBack: () => void;
};

export const VersionsView = ({ sessionId, slotKey, back, onBack }: Props) => {
  const entries = useSlotHistory(sessionId, slotKey);
  const loadSlotHistory = useAppStore((state) => state.loadSlotHistory);
  const upsertSessionSlot = useAppStore((state) => state.upsertSessionSlot);

  useEffect(() => {
    void loadSlotHistory(sessionId, slotKey);
  }, [loadSlotHistory, sessionId, slotKey]);

  return (
    <div className="flex flex-col gap-default">
      {back === undefined ? null : <DrawerBackLink back={back} />}
      <SlotHistoryPanel
        renderAsMarkdown={slotKey !== 'goal'}
        entries={entries}
        onRestore={(entry) => {
          void upsertSessionSlot(sessionId, slotKey, entry.value);
          onBack();
        }}
      />
    </div>
  );
};
