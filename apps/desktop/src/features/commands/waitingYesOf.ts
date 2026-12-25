import { confirmVerbsOf } from './confirmVerbsOf';
import { isStrictConfirm } from './isStrictConfirm';
import type { Plan } from './plan';
import { wordScoreOf } from './resolve/wordScoreOf';
import { wordsOf } from './resolve/wordsOf';
import { riskOf } from './riskOf';
import type { VoiceControl } from './voiceControl';
import type { AnyVoiceCommand } from './voiceCommand';

type Params = {
  readonly text: string;
  readonly plan: Plan | null;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const YES_STARTS: ReadonlySet<string> = new Set([
  'si',
  'sia',
  'yes',
  'yeah',
  'yep',
  'ok',
  'okay',
  'certo',
  'sure',
  'vai',
  'dai',
  'procedi',
]);

const YES_GLUE: ReadonlySet<string> = new Set([
  ...YES_STARTS,
  'per',
  'favore',
  'piacere',
  'grazie',
  'pure',
  'fallo',
  'falla',
  'fai',
  'avanti',
  'conferma',
  'allora',
  'adesso',
  'ora',
  'bene',
  'please',
  'thanks',
  'go',
  'ahead',
  'do',
  'it',
  'now',
  'confirm',
]);

const ARTICLES: ReadonlySet<string> = new Set([
  'il',
  'lo',
  'la',
  'le',
  'l',
  'di',
  'del',
  'della',
  'the',
  'of',
]);

const TURN_WORDS: ReadonlySet<string> = new Set([
  'no',
  'non',
  'ma',
  'pero',
  'anzi',
  'prima',
  'dopo',
  'poi',
  'invece',
  'aspetta',
  'e',
  'but',
  'not',
  'don',
  'dont',
  'wait',
  'instead',
  'first',
  'after',
  'then',
  'and',
]);

const SAME_WORD = 0.7;
const CONFIRM: VoiceControl = { kind: 'confirm', index: null };

export const waitingYesOf = ({ text, plan, commands }: Params): VoiceControl | null => {
  const step = plan?.steps.find((candidate) => candidate.pending?.kind === 'confirm');
  const pending = step?.pending;
  if (step === undefined || pending?.kind !== 'confirm') {
    return null;
  }
  const [first, ...rest] = wordsOf({ text });
  const isYes =
    first !== undefined && (YES_STARTS.has(first) || (first === 'va' && rest[0] === 'bene'));
  if (!isYes || rest.some((word) => TURN_WORDS.has(word))) {
    return null;
  }
  const others = rest.filter((word) => !YES_GLUE.has(word) && !ARTICLES.has(word));
  const command = commands.find((candidate) => candidate.id === step.commandId);
  if (command === undefined || riskOf({ command }) === 'confirm') {
    const isLoose = others.length === 0 && !isStrictConfirm({ text, verb: pending.verb });
    return isLoose ? CONFIRM : null;
  }
  const verbs = confirmVerbsOf({ verb: pending.verb });
  const named = wordsOf({ text: pending.text });
  const isAboutTheStep = others.every(
    (word) =>
      verbs.includes(word) ||
      named.some((target) => wordScoreOf({ spoken: word, target }) >= SAME_WORD),
  );
  return isAboutTheStep ? CONFIRM : null;
};
