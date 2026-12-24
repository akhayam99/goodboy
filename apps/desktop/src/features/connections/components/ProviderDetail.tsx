import { useEffect } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { PaneShell, SkeletonRows } from '@goodboy/ui';
import { useStudioBack } from '../../../shared/hooks/useStudioBack';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { ProviderDetailBody } from '../../providers/ProviderDetailBody';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { refreshStaleProviders } from '../../providers/refreshStaleProviders';
import type { ConnectionsFocus } from '../connectionsFocus';
import { openConnection } from '../openConnection';

type Props = {
  readonly focus: Extract<ConnectionsFocus, { readonly kind: 'provider' }>;
  readonly workspaceId: WorkspaceId | null;
};

const MODELS_SECTION = 'models';

const USAGE_SECTION = 'usage';

export const ProviderDetail = ({ focus, workspaceId }: Props) => {
  const { provider } = focus;
  const info = useAppStore((state) => state.providers.find((item) => item.id === provider));
  const back = useStudioBack({
    word: NAMES.accounts,
    onBack: () => openConnection({ focus: null, isUp: true }),
  });

  useEffect(() => {
    refreshStaleProviders({ providerIds: [provider] });
  }, [provider]);

  if (info === undefined) {
    return (
      <PaneShell page="connections" back={back} title={PROVIDER_LABEL[provider]}>
        <SkeletonRows label={`Loading ${PROVIDER_LABEL[provider]}`} />
      </PaneShell>
    );
  }
  return (
    <ProviderDetailBody
      back={back}
      info={info}
      shouldAutoConnect={focus.action !== undefined && focus.action !== 'update'}
      shouldAutoUpdate={focus.action === 'update'}
      isModelsFocused={focus.section === MODELS_SECTION}
      isUsageFocused={focus.section === USAGE_SECTION}
      workspaceId={workspaceId}
      page="connections"
    />
  );
};
