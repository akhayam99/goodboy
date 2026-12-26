import { PROVIDERS_REPORTING_LIMITS, isApiProvider, limitsChipOf } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { Button, FieldError } from '@goodboy/ui';
import { ProviderGlyph } from '../../../../shared/components/RoutingPicker/ProviderGlyph';
import { useAppStore } from '../../../../store';
import { CLI_LABEL } from '../../../providers/cliLabel';
import { isProviderTurnRunning } from '../../../providers/isProviderTurnRunning';
import { openProviderConnect } from '../../../providers/openProviderConnect';
import { planLabelOf } from '../../../providers/planLabelOf';
import type { ConnectionState } from '../../model/connectionState';
import { connectionStateOf } from '../../model/connectionStateOf';
import { openConnection } from '../../openConnection';
import { AccountListRow } from './AccountListRow';
import { WeekUsage } from './WeekUsage';

type Props = {
  readonly providerId: ProviderId;
  readonly nowMs: number;
};

type LineParams = {
  readonly isKeyed: boolean;
  readonly isReportingLimits: boolean;
};

const usageLineOf = ({ isKeyed, isReportingLimits }: LineParams): string => {
  if (isReportingLimits) {
    return 'No usage yet';
  }
  return isKeyed ? 'Billed per token' : "Doesn't share usage";
};

export const ProviderRow = ({ providerId, nowMs }: Props) => {
  const provider = useAppStore((state) =>
    state.providers.find((candidate) => candidate.id === providerId),
  );
  const limits = useAppStore((state) => state.providerLimits[providerId]);
  const health = useAppStore((state) => state.providerHealth[providerId]);
  const availability = useAppStore((state) => state.providerAvailability[providerId]);
  const cliRequirements = useAppStore((state) => state.cliRequirements);
  const authPlan = useAppStore((state) => state.authResults?.[providerId]?.plan ?? null);
  const lifecycle = useAppStore((state) => state.providerLifecycle[providerId]);
  const updateProviderCli = useAppStore((state) => state.updateProviderCli);
  const isTurnRunning = useAppStore((state) => isProviderTurnRunning({ state, providerId }));
  if (provider === undefined) {
    return null;
  }
  const isUpdateRun = lifecycle.action === 'update';
  const isUpdating = isUpdateRun && lifecycle.phase === 'updating';
  const hasFailed = isUpdateRun && lifecycle.phase === 'error';
  const read = connectionStateOf({
    subject: {
      kind: 'provider',
      provider,
      state: {
        cliRequirements,
        providerLimits: { [providerId]: limits },
        providerHealth: { [providerId]: health },
        providerAvailability: { [providerId]: availability },
      },
      nowMs,
    },
  });
  const state: ConnectionState = isUpdating
    ? { ...read, word: 'Updating', tone: null, wordTone: 'info' }
    : read;
  const isKeyed = isApiProvider({ id: providerId });
  const plan = planLabelOf({ authPlan, limitsPlan: limits?.plan });
  const account = [plan === null ? null : `${plan} plan`, provider.identity].filter(
    (part): part is string => part !== null && part !== '',
  );
  const isUpdateOffered = read.repair === 'update';
  const failure = isUpdateOffered && hasFailed ? "The update didn't finish." : null;
  const wait =
    isUpdateOffered && isTurnRunning && !isUpdating ? 'Waits for running replies to finish.' : null;

  return (
    <AccountListRow
      id={providerId}
      glyph={<ProviderGlyph id={providerId} />}
      name={provider.label}
      detail={
        account.length > 0 ? account.join(' · ') : isKeyed ? 'API key' : CLI_LABEL[providerId]
      }
      state={state}
      usage={
        <WeekUsage
          windows={limitsChipOf({ providerId, limits, nowMs }).windows}
          fallback={usageLineOf({
            isKeyed,
            isReportingLimits: PROVIDERS_REPORTING_LIMITS.includes(providerId),
          })}
        />
      }
      action={
        <>
          {isUpdateOffered ? (
            <Button
              size="sm"
              variant="secondary"
              isBusy={isUpdating}
              disabled={isTurnRunning}
              onClick={() => void updateProviderCli(providerId)}
            >
              Update
            </Button>
          ) : null}
          {read.repair === 'signIn' ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => openProviderConnect({ providerId, connection: provider.connection })}
            >
              Sign in
            </Button>
          ) : null}
        </>
      }
      under={
        failure === null && wait === null ? null : (
          <>
            <FieldError id={`update-${providerId}`} error={failure} />
            {wait === null ? null : <p className="text-meta text-muted-foreground">{wait}</p>}
          </>
        )
      }
      onOpen={() => openConnection({ focus: { kind: 'provider', provider: providerId } })}
    />
  );
};
