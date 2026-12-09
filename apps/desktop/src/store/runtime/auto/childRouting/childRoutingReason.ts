import {
  candidateCauseTextOf,
  catalogModelForId,
  type Candidate,
  type CandidateCause,
  type CandidateList,
} from '@goodboy/core/providers';
import { isProviderId } from '@goodboy/types/helpers';
import { EFFORT_LABEL, EFFORT_LEVELS } from '../../../../features/chat/utils/chat-constants';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';

type ModelParams = {
  readonly candidate: Pick<Candidate, 'provider' | 'model'>;
};

const modelLabel = ({ candidate }: ModelParams): string =>
  catalogModelForId({ provider: candidate.provider, modelId: candidate.model })?.label ??
  candidate.model;

type EffortWordParams = {
  readonly effort: string | null;
};

const effortWordOf = ({ effort }: EffortWordParams): string | null => {
  if (effort === null) {
    return null;
  }
  const level = EFFORT_LEVELS.find((known) => known === effort);
  return level === undefined ? effort : EFFORT_LABEL[level];
};

type HeadParams = {
  readonly candidate: Candidate;
};

const reasonHeadOf = ({ candidate }: HeadParams): string => {
  const weight = candidate.weight ?? null;
  const effort = effortWordOf({ effort: candidate.effort });
  return [
    ...(weight === null ? [] : [`${weight.charAt(0).toUpperCase()}${weight.slice(1)}`]),
    modelLabel({ candidate }),
    PROVIDER_LABEL[candidate.provider],
    ...(effort === null ? [] : [`effort ${effort.toLowerCase()}`]),
  ].join(' · ');
};

type EffortLineParams = {
  readonly candidate: Candidate;
  readonly ignoredEffort: string | null;
};

const effortLineOf = ({ candidate, ignoredEffort }: EffortLineParams): string | null => {
  const weight = candidate.weight ?? null;
  if (weight === null) {
    return null;
  }
  if (ignoredEffort !== null) {
    return `Effort ${ignoredEffort} is not an effort level, default of ${weight} used.`;
  }
  const asked = candidate.effortAsked ?? null;
  if (asked === null) {
    return candidate.effort === null ? null : `Effort not asked, default of ${weight}.`;
  }
  if (candidate.isEffortClamped !== true) {
    return null;
  }
  const askedWord = effortWordOf({ effort: asked })?.toLowerCase() ?? asked;
  const used = effortWordOf({ effort: candidate.effort })?.toLowerCase() ?? null;
  const name = modelLabel({ candidate });
  return used === null
    ? `Effort ${askedWord} not offered by ${name}, it has no effort setting.`
    : `Effort ${askedWord} not offered by ${name}, ${used} used.`;
};

type RuleParams = {
  readonly candidate: Candidate;
  readonly list: CandidateList;
};

const placeLineOf = ({ candidate, list }: RuleParams): string => {
  if (list.rule === 'load') {
    return 'Most room left.';
  }
  const earlier = list.rows.find((row) => row.cause === null && row.order < candidate.order);
  if (earlier !== undefined) {
    const room =
      earlier.room === null ? 'near its limit' : `at ${earlier.room.usedPercent}% of its limit`;
    return `${PROVIDER_LABEL[earlier.provider]} is ${room}.`;
  }
  const used = candidate.room === null ? '' : `, ${Math.round(candidate.room.usedPercent)}% used`;
  const isFirst = list.rows.every((row) => row.order >= candidate.order);
  return isFirst ? `First in your order${used}.` : `First in your order that fits${used}.`;
};

type LineParams = RuleParams & {
  readonly ignoredEffort: string | null;
};

const decisionLineOf = ({ candidate, list, ignoredEffort }: LineParams): string =>
  [
    `${reasonHeadOf({ candidate })}.`,
    placeLineOf({ candidate, list }),
    effortLineOf({ candidate, ignoredEffort }),
  ]
    .filter((part): part is string => part !== null)
    .join(' ');

type AskedParams = {
  readonly provider: string;
  readonly model: string;
};

const askedLabel = ({ provider, model }: AskedParams): string => {
  if (!isProviderId(provider)) {
    return `${provider} ${model}`;
  }
  const label = catalogModelForId({ provider, modelId: model })?.label ?? model;
  return `${PROVIDER_LABEL[provider]} ${label}`;
};

type AskedCauseParams = {
  readonly asked: AskedParams;
  readonly cause: CandidateCause;
};

export const askedCauseTextOf = ({ asked, cause }: AskedCauseParams): string =>
  candidateCauseTextOf({
    cause,
    providerName: isProviderId(asked.provider) ? PROVIDER_LABEL[asked.provider] : null,
  });

type NoAccessParams = {
  readonly asked: AskedParams;
  readonly candidate: Candidate;
};

const noAccessLine = ({ asked, candidate }: NoAccessParams): string => {
  const ran = modelLabel({ candidate });
  const ranLabel =
    asked.provider === candidate.provider ? ran : `${PROVIDER_LABEL[candidate.provider]} ${ran}`;
  if (!isProviderId(asked.provider)) {
    return `${asked.model} is not on your account, so this ran on ${ranLabel}.`;
  }
  const askedModel =
    catalogModelForId({ provider: asked.provider, modelId: asked.model })?.label ?? asked.model;
  return `${askedModel} is not on your ${PROVIDER_LABEL[asked.provider]} account, so this ran on ${ranLabel}.`;
};

export type ChildRoutingWhy =
  | Readonly<{ kind: 'lead'; candidate: Candidate; leadReason: string | null }>
  | Readonly<{
      kind: 'rule';
      candidate: Candidate;
      list: CandidateList;
      ignoredEffort?: string;
    }>
  | Readonly<{
      kind: 'fallback';
      candidate: Candidate;
      list: CandidateList;
      cause: CandidateCause;
      asked: AskedParams;
    }>;

type Params = {
  readonly why: ChildRoutingWhy;
};

export const childRoutingReason = ({ why }: Params): string => {
  if (why.kind === 'lead') {
    const own = why.leadReason?.trim() ?? '';
    return own === '' ? `${PROVIDER_LABEL[why.candidate.provider]}: the Lead's pick` : own;
  }
  if (why.kind === 'rule') {
    return decisionLineOf({
      candidate: why.candidate,
      list: why.list,
      ignoredEffort: why.ignoredEffort ?? null,
    });
  }
  if (why.cause === 'no-access') {
    return noAccessLine({ asked: why.asked, candidate: why.candidate });
  }
  return `The Lead asked for ${askedLabel({ ...why.asked })}: ${askedCauseTextOf({ asked: why.asked, cause: why.cause })}. ${decisionLineOf({ candidate: why.candidate, list: why.list, ignoredEffort: null })}`;
};
