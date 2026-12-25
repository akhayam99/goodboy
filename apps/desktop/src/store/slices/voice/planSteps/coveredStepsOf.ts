import type { CoveredStep, PlanStep } from '../../../../features/commands/plan';
import { riskOf } from '../../../../features/commands/riskOf';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { PlanRun } from '../planPorts';
import type { GetFn } from '../types';
import { plainStepOf } from './plainStepOf';

type Params = {
  readonly get: GetFn;
  readonly planId: string;
  readonly step: PlanStep;
  readonly command: AnyVoiceCommand;
  readonly text: string;
  readonly run: PlanRun;
};

type TextParams = {
  readonly text: string;
};

const MAX_NAMED_CHARS = 120;

const canShareQuestion = ({ text }: TextParams): boolean =>
  text.length <= MAX_NAMED_CHARS && !/[.?!\n](?:\s|$)/.test(text);

export const coveredStepsOf = async ({
  get,
  planId,
  step,
  command,
  text,
  run,
}: Params): Promise<ReadonlyArray<CoveredStep>> => {
  const plan = get().voicePlan;
  if (
    plan === null ||
    plan.id !== planId ||
    step.isConfirmed ||
    riskOf({ command }) !== 'confirm' ||
    !canShareQuestion({ text })
  ) {
    return [];
  }
  const later = plan.steps.filter(
    (candidate) =>
      candidate.index > step.index &&
      candidate.status === 'waiting' &&
      candidate.onlyIf?.outcome !== 'failed',
  );
  const covered: CoveredStep[] = [];
  for (const candidate of later) {
    const plain = await plainStepOf({ get, step: candidate, screen: plan.screen, run });
    if (plain === null || plain.command.id !== command.id) {
      continue;
    }
    const facts = { args: plain.args, state: get() };
    if (plain.command.pre(facts) !== null || !canShareQuestion({ text: plain.text })) {
      continue;
    }
    covered.push({
      index: candidate.index,
      text: plain.text,
      args: plain.args,
      seen: plain.command.seen?.(facts) ?? null,
    });
  }
  return covered;
};
