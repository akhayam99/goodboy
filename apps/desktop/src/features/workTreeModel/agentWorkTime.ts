import { clampEffortForModel } from '@goodboy/core/providers';
import {
  estimateDuration,
  type DurationHistory,
  type DurationUnit,
  type EstimateKey,
} from '@goodboy/core/estimates';
import type { AgentId, AgentRole, EffortLevel, StepSize } from '@goodboy/types';
import { providerIdOf } from '../../shared/utils/providerIdOf';
import { estimateBasis } from './estimateBasis';
import { formatActiveTime, workEstimateOf, type WorkEstimate } from './workTime';
import { agentActiveTime, type WorkTimeSource } from './workTimeSource';

type KeyParams = {
  readonly role: AgentRole;
  readonly provider: string | null;
  readonly model: string | null;
  readonly effort: EffortLevel | null;
  readonly size: StepSize | null;
};

export const estimateKeyOf = ({ role, provider, model, effort, size }: KeyParams): EstimateKey => ({
  role,
  provider,
  model,
  effort:
    model === null || effort === null
      ? effort
      : clampEffortForModel({ model, effort, provider: providerIdOf({ value: provider }) }),
  size,
});

type HistoryEstimateParams = {
  readonly key: EstimateKey;
  readonly unit: DurationUnit;
  readonly history: DurationHistory;
  readonly nowMs: number;
};

const historyWorkEstimate = ({
  key,
  unit,
  history,
  nowMs,
}: HistoryEstimateParams): WorkEstimate | null => {
  const estimate = estimateDuration({ history, unit, key, nowMs });
  return estimate === null
    ? null
    : workEstimateOf({ estimate, basis: estimateBasis({ estimate, key, unit }) });
};

type EstimateParams = {
  readonly key: EstimateKey;
  readonly unit: DurationUnit;
  readonly source: WorkTimeSource;
};

export const workEstimateFor = ({ key, unit, source }: EstimateParams): WorkEstimate | null =>
  source.history === null
    ? null
    : historyWorkEstimate({ key, unit, history: source.history, nowMs: source.nowMs });

type ClockParams = {
  readonly agentId: AgentId;
  readonly unit: DurationUnit;
  readonly isRunning: boolean;
  readonly source: WorkTimeSource;
};

export const agentActiveClock = ({
  agentId,
  unit,
  isRunning,
  source,
}: ClockParams): string | null => {
  const active = agentActiveTime({ agentId, unit, isRunning, source });
  if (!active.hasStarted) {
    return null;
  }
  const label = formatActiveTime({ ms: active.activeMs });
  return label === '' ? null : label;
};
