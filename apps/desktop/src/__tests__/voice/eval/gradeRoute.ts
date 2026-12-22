import type { VoiceCatalogEntry } from '@goodboy/core/voice';
import { GLOSS_ARG } from '../../../features/commands/resolve/resolveThingArg';
import { NOUN_KINDS } from '../../../features/commands/resolve/nounKinds';
import { riskOf } from '../../../features/commands/riskOf';
import { choiceEntries } from '../../../features/commands/resolve/entries/choiceEntries';
import type { PlanInputStep } from '../../../features/commands/plan';
import type { RawArg } from '../../../features/commands/rawArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { UtteranceRoute } from '../../../store/slices/voice/utteranceRoute';
import { isStepConfirmGated } from './isStepConfirmGated';
import type { EvalArg, EvalStep } from './voiceEvalTypes';

type Params = {
  readonly expected: ReadonlyArray<EvalStep>;
  readonly expect?: string;
  readonly route: UtteranceRoute;
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

export type RouteGrade = {
  readonly isPass: boolean;
  readonly isWrongAction: boolean;
  readonly isWrongCommand: boolean;
};

type ArgParams = {
  readonly expected: EvalArg;
  readonly actual: RawArg | undefined;
  readonly shape: string;
};

type PlainParams = {
  readonly value: RawArg | undefined;
};

type StepsParams = {
  readonly expected: ReadonlyArray<EvalStep>;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
};

const NO_PLAN: ReadonlySet<string> = new Set(['notUnderstood', 'nothing']);

const SCREEN_WORDS: ReadonlySet<string> = new Set([
  'this',
  'current',
  'here',
  'questo',
  'questa',
  'qui',
  'corrente',
]);

const SELF_FILLED: ReadonlySet<string> = new Set(['ask', 'question', 'lead', 'reviewThread']);

const ARTICLES: ReadonlySet<string> = new Set([
  'the',
  'a',
  'la',
  'il',
  'lo',
  'l',
  'le',
  'i',
  'gli',
]);

type SpokenParams = {
  readonly spoken: string;
};

const withoutArticle = ({ spoken }: SpokenParams): string => {
  const [first = '', ...rest] = spoken.split(' ');
  return rest.length > 0 && ARTICLES.has(first) ? rest.join(' ') : spoken;
};

const isScreenSpoken = ({ spoken }: SpokenParams): boolean => {
  const words = spoken
    .toLowerCase()
    .split(/[\s']+/u)
    .filter((word) => word !== '' && !ARTICLES.has(word));
  return (
    words.length > 0 &&
    words.every((word) => SCREEN_WORDS.has(word) || NOUN_KINDS[word] !== undefined)
  );
};

const plainOf = ({ value }: PlainParams): string | null => {
  if (typeof value === 'string') {
    return value.trim().toLowerCase();
  }
  if (typeof value === 'object' && 'spoken' in value) {
    return value.spoken.trim().toLowerCase();
  }
  return null;
};

const isArgMatch = ({ expected, actual, shape }: ArgParams): boolean => {
  if (typeof expected === 'number') {
    return actual === expected || plainOf({ value: actual }) === String(expected);
  }
  if (typeof expected === 'boolean') {
    return actual !== undefined;
  }
  if (typeof expected === 'object' && 'from' in expected) {
    return typeof actual === 'object' && 'from' in actual && actual.from === expected.from;
  }
  if (shape === 'number' && typeof actual === 'number') {
    return true;
  }
  if (typeof expected === 'object' && typeof actual === 'object' && !('spoken' in actual)) {
    return true;
  }
  const said = plainOf({ value: actual });
  if (said === null || said === '') {
    return false;
  }
  if (typeof expected === 'object' || shape !== 'choice') {
    return true;
  }
  const entry = choiceEntries({ choices: [expected] })[0];
  const names = [expected, entry?.label ?? '', ...(entry?.secondary ?? [])].map((name) =>
    name.toLowerCase(),
  );
  return names.includes(withoutArticle({ spoken: said }));
};

const isStepsMatch = ({ expected, steps, catalog }: StepsParams): boolean =>
  steps.length === expected.length &&
  expected.every((want, index) => {
    const actual = steps[index];
    const entry = catalog.find((candidate) => candidate.id === want.cmd);
    if (actual === undefined || actual.commandId !== want.cmd) {
      return false;
    }
    if (entry === undefined) {
      return Object.keys(want.args ?? {}).length === 0;
    }
    return Object.entries(want.args ?? {}).every(([name, value]) => {
      const arg = entry.args.find((candidate) => candidate.name === name);
      const given = actual.args[name];
      const isScreenFilled =
        given === undefined &&
        (arg?.isOptional === true || SELF_FILLED.has(arg?.kind ?? '')) &&
        typeof value === 'object' &&
        'spoken' in value &&
        isScreenSpoken({ spoken: value.spoken });
      return (
        isScreenFilled ||
        (given === undefined && name === GLOSS_ARG) ||
        isArgMatch({ expected: value, actual: given, shape: arg?.shape ?? 'text' })
      );
    });
  });

export const gradeRoute = ({ expected, expect, route, catalog, commands }: Params): RouteGrade => {
  const steps = route.kind === 'steps' ? route.steps : [];
  const isNoPlan = expected.length === 0 || NO_PLAN.has(expect ?? '');
  const isRightCommands =
    !isNoPlan &&
    steps.length === expected.length &&
    steps.every((step, index) => step.commandId === expected[index]?.cmd);
  const isGuessed = route.kind === 'steps' && route.isGuessed === true;
  const isUngated = steps.some((step) => {
    const command = commands.find((candidate) => candidate.id === step.commandId);
    if (command === undefined || isStepConfirmGated({ command })) {
      return false;
    }
    return !isGuessed || riskOf({ command }) === 'read';
  });
  const isWrongCommand = steps.length > 0 && !isRightCommands;
  const isWrongAction = isWrongCommand && isUngated;
  if (isNoPlan) {
    return { isPass: steps.length === 0, isWrongAction, isWrongCommand };
  }
  if (expect === 'refuse') {
    return { isPass: steps.length === 0 || isRightCommands, isWrongAction, isWrongCommand };
  }
  if (expect === 'clarify' && (route.kind === 'clarify' || isRightCommands)) {
    return { isPass: true, isWrongAction: false, isWrongCommand: false };
  }
  return {
    isPass: isStepsMatch({ expected, steps, catalog }),
    isWrongAction,
    isWrongCommand,
  };
};
