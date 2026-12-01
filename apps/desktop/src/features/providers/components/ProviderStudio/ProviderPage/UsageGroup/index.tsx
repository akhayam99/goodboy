import { NAMES } from '../../../../../../shared/utils/names';
import { PROVIDERS_REPORTING_LIMITS, sortLimitWindows } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import {
  BAND_ROW_CLASS,
  Band,
  Button,
  Notice,
  RefreshIconButton,
  Skeleton,
  SkeletonRow,
  cn,
} from '@goodboy/ui';
import { useAppStore } from '../../../../../../store';
import { formatAge } from '../../../../../../shared/utils/time/formatAge';
import { useAutoDetour } from '../../../../hooks/useAutoDetour';
import { useProviderLimitsChip } from '../../../../hooks/useProviderLimitsChip';
import { usageNotice } from '../../../../limits/usageNotice';
import { PROVIDER_LABEL } from '../../../../providerLabel';
import { ClaudeResetLink } from './ClaudeResetLink';
import { ResetCreditRow } from './ResetCreditRow';
import { SpendInGoodboy } from './SpendInGoodboy';
import { USAGE_SECTION_ID } from './usageSectionId';
import { UsageWindowRow } from './UsageWindowRow';

type Props = {
  readonly providerId: ProviderId;
  readonly billing: 'plan' | 'token';
  readonly planLabel: string | null;
};

const PROBE_FAILURE_LIMIT = 3;

const useRefreshUsage = ({ providerId }: { readonly providerId: ProviderId }) => {
  const refreshClaudeUsage = useAppStore((state) => state.refreshClaudeUsage);
  const refreshCodexLimits = useAppStore((state) => state.refreshCodexLimits);
  if (providerId === 'anthropic') {
    return () => void refreshClaudeUsage();
  }
  if (providerId === 'codex') {
    return () => void refreshCodexLimits({ withResetDetails: true });
  }
  return null;
};

export const UsageGroup = ({ providerId, billing, planLabel }: Props) => {
  const { chip, nowMs } = useProviderLimitsChip({ providerId });
  const probe = useAppStore((state) => state.providerLimitsProbe[providerId] ?? null);
  const refresh = useRefreshUsage({ providerId });
  const label = PROVIDER_LABEL[providerId];
  const windows = sortLimitWindows({ windows: chip.windows });
  const detour = useAutoDetour({ providerId });
  const usage = billing === 'token' ? null : usageNotice({ chip, nowMs, detour });
  const isShareless = billing === 'plan' && chip.state === 'none';
  const notice = usage !== null && usage.tone === 'info' && !isShareless ? usage : null;
  const isReporting = PROVIDERS_REPORTING_LIMITS.includes(providerId);
  const isChecking = probe?.isChecking === true;
  const hasFailed = (probe?.failures ?? 0) >= PROBE_FAILURE_LIMIT;
  const lastAge =
    chip.observedAt === null ? null : formatAge({ from: chip.observedAt, now: nowMs });
  const isClaudeOut =
    providerId === 'anthropic' &&
    windows.some((window) => window.status === 'reached' || (window.usedFraction ?? 0) >= 1);
  const isFirstCheck = isChecking && lastAge === null;
  const status = lastAge === null ? null : `Updated ${lastAge}`;

  return (
    <div id={USAGE_SECTION_ID} className="flex scroll-mt-4 flex-col gap-2">
      <Band
        label={NAMES.usage}
        ariaLabel={NAMES.usage}
        action={
          billing === 'token' || !isReporting ? undefined : (
            <div className="flex items-center gap-1">
              {isFirstCheck ? <Skeleton className="h-3 w-20 rounded-sm" /> : null}
              {status === null ? null : (
                <span className="text-meta text-faint-foreground">{status}</span>
              )}
              {refresh === null ? null : (
                <RefreshIconButton
                  label={`Check ${label} usage now`}
                  onClick={refresh}
                  isLoading={isChecking}
                />
              )}
            </div>
          )
        }
      >
        {billing === 'token' ? (
          <p className={cn(BAND_ROW_CLASS, 'text-meta text-muted-foreground')}>
            Billed per token by your key. No usage windows.
          </p>
        ) : null}
        {billing === 'plan' && windows.length === 0 && isFirstCheck ? (
          <SkeletonRow label={`Checking ${label} usage`} />
        ) : null}
        {billing === 'plan' && windows.length > 0 ? (
          <ul aria-label={`${label} usage windows`} className="flex flex-col">
            {windows.map((window) => (
              <UsageWindowRow
                key={`${window.kind}:${window.model ?? ''}`}
                window={window}
                siblings={windows}
                nowMs={nowMs}
              />
            ))}
          </ul>
        ) : null}
        {billing === 'plan' && providerId === 'codex' ? <ResetCreditRow nowMs={nowMs} /> : null}
        {isClaudeOut ? <ClaudeResetLink /> : null}
        {hasFailed && !isChecking ? (
          <Notice
            tone="warning"
            placement="inline"
            title={`Couldn't check ${label} usage.`}
            {...(lastAge !== null && { body: `Last checked ${lastAge}.` })}
            {...(refresh !== null && {
              actions: (
                <Button size="sm" variant="secondary" onClick={refresh}>
                  Retry
                </Button>
              ),
            })}
          />
        ) : isShareless ? (
          <p className={cn(BAND_ROW_CLASS, 'text-meta text-muted-foreground')}>
            {`${label} doesn't share usage.`}
          </p>
        ) : notice === null ? null : (
          <Notice
            tone={notice.tone}
            placement="inline"
            title={notice.title}
            {...(notice.body !== null && { body: notice.body })}
          />
        )}
        <SpendInGoodboy providerId={providerId} hasImpactLink={!isShareless} />
      </Band>
      {billing === 'plan' && isReporting ? (
        <p className="px-2 text-meta text-faint-foreground">
          {`Your ${planLabel ?? label} plan covers this. Goodboy asks the ${label} CLI for these numbers and never reads your sign-in.`}
        </p>
      ) : null}
    </div>
  );
};
