import { asRecord } from '../asRecord';
import { extractJson } from '../summarizer/extract-json';
import { validateArg } from './validateArg';
import type { VoiceCatalogEntry, VoiceParsed, VoicePlanArg, VoicePlanStep } from './voiceTypes';

const MAX_STEPS = 8;

type Params = {
  readonly text: string;
  readonly catalog: ReadonlyArray<VoiceCatalogEntry>;
};

type StepParams = {
  readonly value: unknown;
  readonly stepNumber: number;
  readonly entries: ReadonlyMap<string, VoiceCatalogEntry>;
};

type StepCheck =
  | { readonly kind: 'ok'; readonly step: VoicePlanStep }
  | { readonly kind: 'invalid'; readonly error: string };

const checkStep = ({ value, stepNumber, entries }: StepParams): StepCheck => {
  const record = asRecord({ value });
  const command = record?.command;
  if (typeof command !== 'string') {
    return { kind: 'invalid', error: `Step ${stepNumber} has no command.` };
  }
  const entry = entries.get(command);
  if (entry === undefined) {
    return { kind: 'invalid', error: `Step ${stepNumber}: ${command} is not in the catalog.` };
  }
  const given = record?.args === undefined ? {} : asRecord({ value: record.args });
  if (given === null) {
    return { kind: 'invalid', error: `Step ${stepNumber}: args must be an object.` };
  }
  const extra = Object.keys(given).find((name) => !entry.args.some((arg) => arg.name === name));
  if (extra !== undefined) {
    return { kind: 'invalid', error: `Step ${stepNumber}: ${command} has no arg ${extra}.` };
  }
  const args: { [name: string]: VoicePlanArg } = {};
  for (const arg of entry.args) {
    const raw = Object.hasOwn(given, arg.name) ? given[arg.name] : undefined;
    if (raw === undefined && arg.isOptional) {
      continue;
    }
    if (raw === undefined) {
      return { kind: 'invalid', error: `Step ${stepNumber}: ${command} needs arg ${arg.name}.` };
    }
    const checked = validateArg({ arg, value: raw, stepNumber });
    if (checked.kind === 'invalid') {
      return checked;
    }
    args[arg.name] = checked.value;
  }
  return { kind: 'ok', step: { command, args } };
};

const parsedJsonOf = ({ text }: Pick<Params, 'text'>): unknown => {
  try {
    return JSON.parse(extractJson({ raw: text }));
  } catch {
    return undefined;
  }
};

export const parseVoiceAnswer = ({ text, catalog }: Params): VoiceParsed => {
  const record = asRecord({ value: parsedJsonOf({ text }) });
  if (record === null) {
    return { kind: 'invalid', error: 'The answer was not one JSON object.' };
  }
  const rawSteps = record.steps ?? [];
  if (!Array.isArray(rawSteps)) {
    return { kind: 'invalid', error: 'steps must be a list.' };
  }
  if (rawSteps.length > MAX_STEPS) {
    return { kind: 'invalid', error: `A plan has at most ${MAX_STEPS} steps.` };
  }
  if (rawSteps.length === 0) {
    const question = record.clarify;
    if (record.notUnderstood !== true && typeof question === 'string' && question.trim() !== '') {
      return { kind: 'clarify', question: question.trim() };
    }
    return { kind: 'notUnderstood' };
  }
  const entries = new Map(catalog.map((entry) => [entry.id, entry]));
  const steps: Array<VoicePlanStep> = [];
  for (const [index, value] of rawSteps.entries()) {
    const checked = checkStep({ value, stepNumber: index + 1, entries });
    if (checked.kind === 'invalid') {
      return checked;
    }
    steps.push(checked.step);
  }
  return { kind: 'plan', steps };
};
