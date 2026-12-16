import type { AnyVoiceCommand } from '../voiceCommand';
import { fastIndexOf } from './fastIndexOf';
import type { FastGroup, FastVerdict } from './fastTypes';
import { hasConjunction } from './hasConjunction';
import { matchPattern } from './matchPattern';
import { stepFromMatch } from './stepFromMatch';
import { tokensOf } from './tokensOf';
import { trimFillers } from './trimFillers';
import type { PlanInputStep } from '../plan';

type Params = {
  readonly text: string;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type Found = {
  readonly wordCount: number;
  readonly step: PlanInputStep;
};

const NONE: FastVerdict = { kind: 'none' };

const MULTI: FastVerdict = { kind: 'multi' };

export const matchFastLane = ({ text, commands }: Params): FastVerdict => {
  const tokens = trimFillers({ tokens: tokensOf({ text }) });
  const first = tokens[0];
  if (first === undefined) {
    return NONE;
  }
  if (hasConjunction({ tokens })) {
    return MULTI;
  }
  const bucket = fastIndexOf({ commands }).get(first.key) ?? [];
  const found: Found[] = [];
  let isBroken = false;
  for (const pattern of bucket) {
    const slots = matchPattern({ pattern, tokens });
    if (slots === null) {
      continue;
    }
    const made = stepFromMatch({ text, tokens, pattern, slots });
    if (made.kind === 'broken') {
      isBroken = true;
    }
    if (made.kind === 'step') {
      found.push({ wordCount: pattern.wordCount, step: made.step });
    }
  }
  if (found.length === 0) {
    return isBroken ? MULTI : NONE;
  }
  const counts = [...new Set(found.map((item) => item.wordCount))].sort((a, b) => b - a);
  const groups = counts.map((count): FastGroup => {
    const steps = found.filter((item) => item.wordCount === count).map((item) => item.step);
    return steps.filter(
      (step, index) => steps.findIndex((other) => other.commandId === step.commandId) === index,
    );
  });
  return { kind: 'match', groups };
};
