import { Suspense, lazy, useEffect } from 'react';
import { useAppStore } from '../../../store';

const MailWatch = lazy(async () => ({ default: (await import('./MailWatch')).MailWatch }));

export const MailBridge = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const shownKey = useAppStore((state) =>
    state.mailWorkspaceAccounts
      .filter((row) => row.workspaceId === state.currentWorkspaceId)
      .map(({ accountId }) => {
        const account = state.mailAccounts?.find((entry) => entry.id === accountId);
        return [accountId, account?.macId ?? '', account?.address ?? ''].join(' ');
      })
      .join('\n'),
  );

  useEffect(() => {
    const read = (): void => void useAppStore.getState().loadMailAccounts();
    read();
    window.addEventListener('focus', read);
    return () => window.removeEventListener('focus', read);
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
