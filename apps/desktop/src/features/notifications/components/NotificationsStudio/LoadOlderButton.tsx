import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

export const LoadOlderButton = () => {
  const isLoading = useAppStore((state) => state.notificationsLoading);
  const loadOlderNotifications = useAppStore((state) => state.loadOlderNotifications);
  return (
    <Button
      variant="secondary"
      size="xs"
      isBusy={isLoading}
      busyLabel="Loading"
      onClick={() => void loadOlderNotifications()}
    >
      Load older
    </Button>
  );
};
