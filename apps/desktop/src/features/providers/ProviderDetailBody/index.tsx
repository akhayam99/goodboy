import { useEffect } from 'react';
import { PROVIDER_FLAGS, isApiProvider } from '@goodboy/core/providers';
import type { WorkspaceId } from '@goodboy/types';
import {
  ErrorStrip,
  PaneShell,
  RefreshIconButton,
  appScrollIntoView,
  tintClasses,
} from '@goodboy/ui';
import type { FramePage, PageBack } from '@goodboy/ui';
import type { ProviderDisplayInfo } from '../providers';
import { useAppStore } from '../../../store';
import { MonthlyLimit } from '../../budget/MonthlyLimit';
import { ProviderMenu } from '../../actions/ProviderMenu';
import { useProviderTarget } from '../hooks/useProviderTarget';
import { ProviderConnect } from '../components/ProviderConnect';
import { AccountGroup } from '../components/ProviderStudio/ProviderPage/AccountGroup';
import { CliGroup } from '../components/ProviderStudio/ProviderPage/AccountGroup/CliGroup';
import { McpGroup } from '../components/ProviderStudio/ProviderPage/McpGroup';
import { ModelsGroup } from '../components/ProviderStudio/ProviderPage/ModelsGroup';
import { ProviderAttentionNotice } from '../components/ProviderStudio/ProviderPage/ProviderAttentionNotice';
import { ProviderHealthNotice } from '../components/ProviderStudio/ProviderPage/ProviderHealthNotice';
import { UsageGroup } from '../components/ProviderStudio/ProviderPage/UsageGroup';
import { USAGE_SECTION_ID } from '../components/ProviderStudio/ProviderPage/UsageGroup/usageSectionId';
import { usePlanLabel } from '../components/ProviderStudio/ProviderPage/usePlanLabel';
import { PermissionsFold } from './PermissionsFold';
import { ProviderTitle } from './ProviderTitle';
import { useProviderStateWord } from './useProviderStateWord';

type Props = {
  readonly back?: PageBack;
  readonly info: ProviderDisplayInfo;
  readonly shouldAutoConnect: boolean;
  readonly shouldAutoUpdate: boolean;
  readonly isModelsFocused: boolean;
  readonly isUsageFocused?: boolean;
  readonly workspaceId: WorkspaceId | null;
  readonly page?: FramePage;
  readonly animationClassName?: string;
};

export const ProviderDetailBody = ({
  back,
  info,
  shouldAutoConnect,
  shouldAutoUpdate,
  isModelsFocused,
  isUsageFocused = false,
  page,
  animationClassName,
  workspaceId,
}: Props) => {
  const id = info.id;
  const connectPhase = useAppStore((s) => s.providerConnect[id]?.phase ?? 'idle');
  const planLabel = usePlanLabel({ providerId: id });
  const isApi = isApiProvider({ id });

  const isSettled =
    connectPhase === 'idle' || connectPhase === 'cancelled' || connectPhase === 'success';
  const isCheckable = info.connection === 'connected' || info.connection === 'cannot_check';
  const isReady = isApi
    ? info.connection !== 'missing' && info.connection !== 'error' && info.connection !== 'unknown'
    : isCheckable && isSettled;
  const hasDetectionError = !isApi && info.connection === 'error' && isSettled;
  const hasDetectedCli =
    !isApi &&
    (isCheckable ||
      info.connection === 'installed_disconnected' ||
      (info.connection === 'error' && info.version !== null));
  const { target, isChecking, isHistoryOpen, refresh, closeHistory } = useProviderTarget({
    info,
    isReady,
  });
  const stateWord = useProviderStateWord({ info });
  const onRefresh = () => void refresh();
  const isUsageShown = isUsageFocused && isReady;

  useEffect(() => {
    if (!isUsageShown) {
      return;
    }
    appScrollIntoView({ element: document.getElementById(USAGE_SECTION_ID), block: 'start' });
  }, [isUsageShown]);

  return (
    <PaneShell
      scroll="body"
      back={back}
      {...(page !== undefined && { page })}
      {...(animationClassName !== undefined && { animationClassName })}
      title={<ProviderTitle providerId={id} label={info.label} />}
      meta={<span className={tintClasses(stateWord.tone).text}>{stateWord.word}</span>}
      actions={
        <>
          <RefreshIconButton
            label={`Check ${info.label} again`}
            isLoading={isChecking}
            onClick={onRefresh}
          />
          <ProviderMenu target={target} />
        </>
      }
    >
      <ProviderHealthNotice
        info={info}
        isChecking={isChecking}
        onCheckAgain={onRefresh}
        target={target}
      />
      {isReady && !isApi ? <ProviderAttentionNotice providerId={id} /> : null}
      {hasDetectionError ? (
        <ErrorStrip
          labels={[`the ${info.label} CLI`]}
          error={new Error(info.error ?? `Check that the ${info.label} CLI is installed.`)}
          isBusy={isChecking}
          onRetry={onRefresh}
        />
      ) : null}
      {!isApi && !isReady && !hasDetectionError ? (
        <ProviderConnect
          providerId={id}
          chrome="studio"
          autoStart={shouldAutoConnect}
          onDone={onRefresh}
        />
      ) : null}
      {hasDetectedCli && !isReady ? <CliGroup info={info} autoUpdate={shouldAutoUpdate} /> : null}
      {isReady ? <UsageGroup providerId={id} billing={isApi ? 'token' : 'plan'} /> : null}
      {isReady ? <MonthlyLimit providerId={id} /> : null}
      {isReady ? <ModelsGroup providerId={id} isFocused={isModelsFocused} /> : null}
      {isReady || isApi ? (
        <AccountGroup
          info={info}
          planLabel={planLabel}
          autoUpdate={shouldAutoUpdate}
          target={target}
          isHistoryOpen={isHistoryOpen}
          onCloseHistory={closeHistory}
        />
      ) : null}
      {isReady && PROVIDER_FLAGS[id].hasMcpSignIn ? (
        <McpGroup providerId={id} workspaceId={workspaceId} />
      ) : null}
      {isReady ? <PermissionsFold providerId={id} /> : null}
    </PaneShell>
  );
};
