import { confirmVerbsOf } from './confirmVerbsOf';
import type { PlanInputStep } from './plan';
import { wordsOf } from './resolve/wordsOf';
import { riskOf } from './riskOf';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly text: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const CONFIRM_VERBS: ReadonlyArray<string> = [
  'merge',
  'push',
  'delete',
  'send',
  'allow',
  'approve',
];

const ITALIAN_INFINITIVES: ReadonlyArray<string> = [
  'mergiare',
  'pushare',
  'eliminare',
  'cancellare',
  'inviare',
  'mandare',
  'consentire',
  'permettere',
  'approvare',
];

const LEAD_WORDS: ReadonlySet<string> = new Set([
  'ok',
  'okay',
  'ora',
  'adesso',
  'now',
  'please',
  'e',
  'and',
  'then',
  'poi',
  'allora',
  'dai',
  'so',
  'just',
  'puoi',
  'potresti',
  'can',
  'could',
  'you',
  'per',
  'favore',
]);

const OTHER_SENSE_WORDS: ReadonlySet<string> = new Set([
  'back',
  'down',
  'tomorrow',
  'later',
  'domani',
  'dopo',
  'archivio',
  'archive',
  'segnalazione',
  'report',
]);

const CONFIRM_WORDS: ReadonlySet<string> = new Set([
  ...CONFIRM_VERBS.flatMap((verb) => confirmVerbsOf({ verb })),
  ...ITALIAN_INFINITIVES,
]);

export const isConfirmVerbMiss = ({ text, steps, commands }: Params): boolean => {
  const words = wordsOf({ text });
  const head = words.find((word) => !LEAD_WORDS.has(word));
  if (head === undefined || !CONFIRM_WORDS.has(head)) {
    return false;
  }
  if (words.some((word) => OTHER_SENSE_WORDS.has(word))) {
    return false;
  }
  return !steps.some((step) => {
    const command = commands.find((candidate) => candidate.id === step.commandId);
    return command !== undefined && riskOf({ command }) === 'confirm';
  });
};
