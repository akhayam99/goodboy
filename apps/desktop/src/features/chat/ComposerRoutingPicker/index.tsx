import { RoutingPicker } from '../../../shared/components/RoutingPicker';
import { ProviderUsagePill } from '../components/ProviderUsagePill';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { EFFORT_LABEL, modelLabel } from '../utils/chat-constants';
import type { useTurnRouting } from '../../../shared/hooks/useTurnRouting';

type FullRouting = ReturnType<typeof useTurnRouting>;

type ComposerRouting = Pick<
  FullRouting,
  | 'effectiveProvider'
  | 'effectiveModelId'
  | 'effectiveEffort'
  | 'connectedProviderIds'
  | 'allowOverride'
  | 'isOverridden'
  | 'referenceProvider'
  | 'referenceModel'
  | 'referenceEffort'
  | 'onSelectRoute'
  | 'onResetTurnOverride'
>;

type Props = {
  readonly routing: ComposerRouting;
  readonly isKeyed?: boolean;
  readonly isEffortHidden?: boolean;
};

export const ComposerRoutingPicker = ({
  routing,
  isKeyed = true,
  isEffortHidden = false,
}: Props) => {
  const overrideDisabledTitle = !routing.allowOverride
    ? 'this session was created without per-turn routing overrides'
    : undefined;

  return (
    <RoutingPicker
      variant="pill"
      ariaLabel="Model routing"
      {...(isKeyed && {
        openEvent: 'goodboy:open-model-picker',
        effortEvent: 'goodboy:open-effort-picker',
        shortcut: 'session.model',
        effortShortcut: 'session.effort',
      })}
      provider={routing.effectiveProvider}
      model={routing.effectiveModelId}
      effort={{ editable: true, value: routing.effectiveEffort }}
      connectedProviders={routing.connectedProviderIds}
      isEffortHidden={isEffortHidden}
      disabled={!routing.allowOverride}
      disabledTitle={overrideDisabledTitle}
      overridden={routing.isOverridden}
      defaultSummary={`${PROVIDER_LABEL[routing.referenceProvider]} · ${modelLabel(
        routing.referenceModel,
        routing.referenceProvider,
      )} · ${EFFORT_LABEL[routing.referenceEffort]}`}
      budget={
        <span className="inline-flex shrink-0 @max-lg:hidden">
          <ProviderUsagePill provider={routing.effectiveProvider} />
        </span>
      }
      onChange={routing.onSelectRoute}
      onReset={routing.onResetTurnOverride}
    />
  );
};
