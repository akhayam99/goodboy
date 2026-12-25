import { Suspense, lazy, useEffect } from 'react';
import { useAppStore } from '../../../store';

const MailWatch = lazy(async () => ({ default: (await import('./MailWatch')).MailWatch }));

export const MailBridge = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const shownKey = useAppStore((state) =>
    state.mailWorkspaceAccounts
      .filter((row) => row.workspaceId === state.currentWorkspaceId)
      .map((row) => row.accountId)
      .join(' '),
  );

  useEffect(() => {
    void useAppStore.getState().loadMailAccounts();
  }, []);

  if (workspaceId === null || shownKey === '') {
    return null;
  }
  return (
    <Suspense fallback={null}>
      <MailWatch key={workspaceId} workspaceId={workspaceId} shownKey={shownKey} />
    </Suspense>
  );
};
