import { brandId, type MountId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { MountsScene } from '../MountsScene';

const SESSION_ID = brandId<SessionId>({ value: 'mock-session-mount-rows' });
const POSTINGS_MOUNT = brandId<MountId>({ value: 'mock-mount-ledger-postings' });

const seedDockedCard = (): void => {
  useAppStore.getState().openDrawer({
    kind: 'pull-request',
    sessionId: SESSION_ID,
    payload: { mountId: POSTINGS_MOUNT },
  });
};

export const OverviewCardDockedScene = () => (
  <MountsScene variant="full" onSeeded={seedDockedCard} />
);
