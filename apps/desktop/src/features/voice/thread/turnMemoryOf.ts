import type { VoiceTurnItem } from '@goodboy/types';
import type { Plan } from '../../commands/plan';
import { unquotedOf } from '../../commands/unquotedOf';
import { lookLabelOf } from '../loop/lookLabelOf';
import { stepResultOf } from '../loop/stepResultOf';
import { answerLineOf } from './answerLineOf';
import type { VoiceTurnInput } from './voiceTurnInput';

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly plan: Plan | null;
};

type TurnMemory = Pick<VoiceTurnInput, 'reads' | 'steps' | 'answer' | 'rows' | 'tools'>;

const TOOLS_KEPT = 3;

export const turnMemoryOf = ({ items, plan }: Params): TurnMemory => {
  const reads = items.flatMap((item) =>
    item.kind === 'read' ? [`${lookLabelOf({ tool: item.tool })}: ${item.concluded}`] : [],
  );
  const steps = (plan?.steps ?? []).map((step) =>
    unquotedOf({ text: stepResultOf({ step }).text, quoted: step.quoted }),
  );
  const said = items.flatMap((item) => (item.kind === 'answer' ? [item.markdown] : []));
  const given = (plan?.steps ?? []).flatMap((step) =>
    step.outcome !== null && step.outcome.isOk && step.outcome.answer !== undefined
      ? [answerLineOf({ answer: step.outcome.answer })]
      : [],
  );
  const answer = said[said.length - 1] ?? (given.length > 0 ? given.join('; ') : undefined);
  const rows = (plan?.steps ?? [])
    .flatMap((step) =>
      step.outcome !== null && step.outcome.isOk ? (step.outcome.answer?.items ?? []) : [],
    )
    .flatMap(({ target, label }) =>
      target.kind === 'session' ? [{ kind: 'session', id: target.sessionId, label }] : [],
    );
  const tools = [...new Set((plan?.steps ?? []).map((step) => step.commandId))].slice(
    0,
    TOOLS_KEPT,
  );
  return {
    reads,
    steps,
    ...(answer === undefined ? {} : { answer }),
    ...(rows.length > 0 ? { rows } : {}),
    ...(tools.length > 0 ? { tools } : {}),
  };
};
