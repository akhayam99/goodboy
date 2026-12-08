import { Boxes } from '@goodboy/ui/icons';
import { Button, EmptyState } from '@goodboy/ui';
import { openConnection } from '../../../../connections/openConnection';

export const NoProvidersNotice = () => {
  const openProviderSettings = () => {
    openConnection({ focus: null });
  };

  return (
    <EmptyState
      size="section"
      icon={Boxes}
      title="No providers connected"
      description="Connect a provider to draft steps."
      action={
        <Button size="sm" onClick={openProviderSettings}>
          Open providers
        </Button>
      }
    />
  );
};
