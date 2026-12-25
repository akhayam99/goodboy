import type { ReactNode } from 'react';
import { BAND_ROW_CLASS, cn, ICON_SIZE, Notice } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../../../../store/store';

import { formatErrorForHumans } from '../../../../../../chat/formatErrorForHumans';
import type { ProviderDisplayInfo } from '../../../../../providers';
import type { ConnectionTestResult } from '../../../../../../../store/slices/providers/types';
import { canTestConnection } from '../../../../../canTestConnection';

type SentenceParams = {
  readonly label: string;
  readonly result: ConnectionTestResult;
};

type OutcomeParams = SentenceParams & {
  readonly outcome: Exclude<ConnectionTestResult['outcome'], 'refused'>;
};

const outcomeSentenceOf = ({ label, result, outcome }: OutcomeParams): string => {
  switch (outcome) {
    case 'answered':
      return `${label} answered in ${(result.millis / 1000).toFixed(1)} s.`;
    case 'timed_out':
      return `${label} didn't answer in ${result.secs ?? 0} s.`;
    case 'empty':
      return `${label} returned no models.`;
    case 'unsupported':
      return `${label} has no account test.`;
    default: {
      const unreachable: never = outcome;
      return unreachable;
    }
  }
};

type Props = {
  readonly info: ProviderDisplayInfo;
  readonly children: ReactNode;
};

export const ConnectionTest = ({ info, children }: Props) => {
  const test = useAppStore((state) => state.providerConnectionTests[info.id]);
  const result = test?.result ?? null;
  const canTest = canTestConnection({ providerId: info.id });
  const refusal =
    result?.outcome === 'refused'
      ? formatErrorForHumans({ message: result.detail, providerId: info.id })
      : null;
  return (
    <div className="flex flex-col gap-2">
      <div className={cn(BAND_ROW_CLASS, 'gap-default text-meta')}>{children}</div>
      {canTest && refusal !== null ? (
        <Notice
          tone="danger"
          placement="inline"
          role="status"
          title={refusal.body ?? `${info.label} did not accept the call.`}
          detail={refusal.detail}
        />
      ) : null}
      {canTest && result !== null && result.outcome !== 'refused' ? (
        <div
          role="status"
          className={cn(
            'flex items-center gap-2 px-3 text-meta',
            result.isOk ? 'text-muted-foreground' : 'text-danger',
          )}
        >
          {result.isOk ? <Check size={ICON_SIZE.row} aria-hidden /> : null}
          <span>{outcomeSentenceOf({ label: info.label, result, outcome: result.outcome })}</span>
        </div>
      ) : null}
    </div>
  );
};
