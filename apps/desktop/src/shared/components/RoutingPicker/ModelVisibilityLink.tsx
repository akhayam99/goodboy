import { Settings2 } from '@goodboy/ui/icons';
import type { ProviderId } from '@goodboy/types';
import { ICON_SIZE, IconButton } from '@goodboy/ui';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';
import { openWorkspacePage } from '../../../features/workspace/openWorkspacePage';

type Props = {
  readonly provider: ProviderId;
  readonly onNavigate: () => void;
};

export const ModelVisibilityLink = ({ provider, onNavigate }: Props) => {
  const label = `Choose which ${PROVIDER_LABEL[provider]} models show here`;
  return (
    <IconButton
      icon={Settings2}
      label={label}
      size="xs"
      iconSize={ICON_SIZE.control}
      onClick={() => {
        onNavigate();
        openWorkspacePage({ section: 'models', row: 'models-by-weight' });
      }}
      className="size-5"
    />
  );
};
