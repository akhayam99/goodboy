import { asRecord } from '../asRecord';
import { looksLikeId } from './looksLikeId';
import { isHandle } from './tools/isHandle';
import type { VoiceArgCheck as ArgCheck, VoiceArgShape, VoiceCatalogArg } from './voiceTypes';

type Params = {
  readonly arg: VoiceCatalogArg;
  readonly value: unknown;
  readonly stepNumber: number;
};

const STEP_PREFIX = 'step';

type RefParams = {
  readonly from: string;
  readonly stepNumber: number;
};

const isEarlierStep = ({ from, stepNumber }: RefParams): boolean => {
  if (!from.startsWith(STEP_PREFIX)) {
    return false;
  }
  const digits = from.slice(STEP_PREFIX.length);
  const isDigits = digits !== '' && [...digits].every((char) => char >= '0' && char <= '9');
  if (!isDigits) {
    return false;
  }
  const index = Number(digits);
  return index >= 1 && index < stepNumber;
};

const EXPECTED: Readonly<Record<VoiceArgShape, string>> = {
  object: 'must be {"spoken": "<words>"}, {"from": "stepN"} or {"handle": "<handle>"}.',
  choice: 'must be one value from its list.',
  text: 'must be a text.',
  number: 'must be a number or the words said for it.',
};

const ID_CHECKED: ReadonlySet<VoiceArgShape> = new Set<VoiceArgShape>(['object', 'choice']);

type SpokenParams = {
  readonly arg: VoiceCatalogArg;
  readonly spoken: string;
  readonly where: string;
};

const checkSpoken = ({ arg, spoken, where }: SpokenParams): ArgCheck => {
  if (spoken.trim() === '') {
    return { kind: 'invalid', error: `${where} is empty.` };
  }
  if (ID_CHECKED.has(arg.shape) && looksLikeId({ value: spoken })) {
    return { kind: 'invalid', error: `${where} looks like an id. Use the words that were said.` };
  }
  return { kind: 'ok', value: arg.shape === 'object' ? { spoken } : spoken };
};

export const validateArg = ({ arg, value, stepNumber }: Params): ArgCheck => {
  const where = `Arg ${arg.name} of step ${stepNumber}`;
  if (arg.shape === 'number' && typeof value === 'number') {
    return Number.isFinite(value)
      ? { kind: 'ok', value }
      : { kind: 'invalid', error: `${where} must be a number.` };
  }
  if (arg.shape !== 'object' && typeof value === 'string') {
    return checkSpoken({ arg, spoken: value, where });
  }
  const record = asRecord({ value });
  const keys = record === null ? [] : Object.keys(record);
  const spoken = record?.spoken;
  if (keys.length === 1 && typeof spoken === 'string') {
    return checkSpoken({ arg, spoken, where });
  }
  const from = record?.from;
  if (arg.shape === 'object' && keys.length === 1 && typeof from === 'string') {
    return isEarlierStep({ from, stepNumber })
      ? { kind: 'ok', value: { from: `${STEP_PREFIX}${Number(from.slice(STEP_PREFIX.length))}` } }
      : { kind: 'invalid', error: `${where} must point to an earlier step.` };
  }
  const handle = record?.handle;
  if (arg.shape === 'object' && keys.length === 1 && typeof handle === 'string') {
    return isHandle({ value: handle })
      ? { kind: 'ok', value: { handle } }
      : { kind: 'invalid', error: `${where} has a handle that is not one a look tool gave.` };
  }
  return { kind: 'invalid', error: `${where} ${EXPECTED[arg.shape]}` };
};
