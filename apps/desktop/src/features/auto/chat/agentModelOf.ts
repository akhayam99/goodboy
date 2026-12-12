import type { AgentId, MeasuredTurnSpan, ProviderId } from '@goodboy/types';
import { modelLineOf, type ModelLine } from '../../providers/modelLine/modelLineOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import type { DelegationCardModel } from './delegationCardOf';

export type AgentModel = Readonly<{
  provider: ProviderId;
  label: string;
  text: string;
  detail: string;
}>;

type Params = {
  readonly agentId: AgentId;
  readonly card: DelegationCardModel;
  readonly spans: ReadonlyArray<MeasuredTurnSpan>;
};

type LineParams = {
  readonly line: ModelLine | null;
};

type LastSpanParams = {
  readonly agentId: AgentId;
  readonly spans: ReadonlyArray<MeasuredTurnSpan>;
};

const lastSpanOf = ({ agentId, spans }: LastSpanParams): MeasuredTurnSpan | null =>
  spans
    .filter((span) => span.agentId === agentId)
    .reduce<MeasuredTurnSpan | null>(
      (latest, span) => (latest === null || span.endedAtMs >= latest.endedAtMs ? span : latest),
      null,
    );

const modelTextOf = ({ line }: LineParams): AgentModel | null => {
  if (line === null || line.provider === null) {
    return null;
  }
  const provider = PROVIDER_LABEL[line.provider];
  const text =
    line.rawId === null && line.name !== provider ? `${provider} · ${line.name}` : provider;
  const label = line.rawId === null && line.name !== provider ? line.name : provider;
  const detail = [text, line.effort].filter((part) => part !== null && part !== '').join(' · ');
  return { provider: line.provider, label, text, detail };
};

export const agentModelOf = ({ agentId, card, spans }: Params): AgentModel | null => {
  const span = lastSpanOf({ agentId, spans });
  if (span === null) {
    return modelTextOf({ line: card.modelLine });
  }
  return modelTextOf({
    line: modelLineOf({
      provider: span.provider,
      model: span.model.trim() === '' ? null : span.model,
      effort: span.effort,
    }),
  });
};
