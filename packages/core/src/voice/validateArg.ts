import { asRecord } from '../asRecord';
import { looksLikeId } from './looksLikeId';
import type { VoiceArgCheck as ArgCheck, VoiceCatalogArg } from './voiceTypes';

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

type SpokenParams = {
  readonly arg: VoiceCatalogArg;
  readonly spoken: string;
  readonly where: string;
};

const checkSpoken = ({ arg, spoken, where }: SpokenParams): ArgCheck => {
  if (spoken.trim() === '') {
    return { kind: 'invalid', error: `${where} is empty.` };
  }
  if (looksLikeId({ value: spoken })) {
    return { kind: 'invalid', error: `${where} looks like an id. Use the words that were said.` };
  }
  return { kind: 'ok', value: arg.shape === 'choice' ? spoken : { spoken } };
};

export const validateArg = ({ arg, value, stepNumber }: Params): ArgCheck => {
  const where = `Arg ${arg.name} of step ${stepNumber}`;
  if (arg.shape === 'number') {
    return typeof value === 'number' && Number.isFinite(value)
      ? { kind: 'ok', value }
      : { kind: 'invalid', error: `${where} must be a JSON number.` };
  }
  if (arg.shape === 'text') {
    return typeof value === 'string' && value.trim() !== ''
      ? { kind: 'ok', value }
      : { kind: 'invalid', error: `${where} must be a text.` };
  }
  if (arg.shape === 'choice' && typeof value === 'string') {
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
  return arg.shape === 'choice'
    ? { kind: 'invalid', error: `${where} must be one of ${arg.choices.join(', ')}.` }
    : { kind: 'invalid', error: `${where} must be {"spoken": "<words>"} or {"from": "stepN"}.` };
};
