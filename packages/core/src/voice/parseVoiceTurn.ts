import { asRecord } from '../asRecord';
import { extractJson } from '../summarizer/extract-json';
import { isBareQuestion } from './isBareQuestion';
import { isHandle } from './tools/isHandle';
import type { VoiceTool } from './tools/voiceTool';
import { validateArg } from './validateArg';
import { VOICE_LOOP_LIMITS } from './voiceLoopLimits';
import { VOICE_MEMORY_LIMITS } from './voiceMemoryLimits';
import type { VoiceOnlyIf, VoiceToolCall, VoiceTurnParsed } from './voiceTurnTypes';
import type { VoicePlanArg } from './voiceTypes';

type Params = {
  readonly text: string;
  readonly tools: ReadonlyArray<VoiceTool>;
  readonly doOffset: number;
};

type CallParams = {
  readonly value: unknown;
  readonly tools: ReadonlyMap<string, VoiceTool>;
  readonly stepNumber: number;
};

type CallCheck =
  | { readonly kind: 'ok'; readonly call: VoiceToolCall; readonly tool: VoiceTool }
  | { readonly kind: 'invalid'; readonly error: string };

type OnlyIfParams = {
  readonly value: unknown;
  readonly stepNumber: number;
};

type OnlyIfCheck =
  | { readonly kind: 'ok'; readonly onlyIf: VoiceOnlyIf | null }
  | { readonly kind: 'invalid'; readonly error: string };

type TextParams = {
  readonly value: unknown;
};

const ONLY_IF_OUTCOMES: ReadonlyArray<string> = ['ok', 'failed'];

const onlyIfOf = ({ value, stepNumber }: OnlyIfParams): OnlyIfCheck => {
  if (value === undefined) {
    return { kind: 'ok', onlyIf: null };
  }
  const record = asRecord({ value });
  const step = record?.step;
  const outcome = record?.outcome;
  const isStep = typeof step === 'number' && Number.isInteger(step);
  if (!isStep || step < 1 || step >= stepNumber) {
    return { kind: 'invalid', error: `Step ${stepNumber}: onlyIf must name an earlier step.` };
  }
  if (typeof outcome !== 'string' || !ONLY_IF_OUTCOMES.includes(outcome)) {
    return { kind: 'invalid', error: `Step ${stepNumber}: onlyIf outcome is ok or failed.` };
  }
  return { kind: 'ok', onlyIf: { step, outcome: outcome === 'ok' ? 'ok' : 'failed' } };
};

const checkCall = ({ value, tools, stepNumber }: CallParams): CallCheck => {
  const record = asRecord({ value });
  const name = record?.tool;
  if (typeof name !== 'string') {
    return { kind: 'invalid', error: `Call ${stepNumber} has no tool.` };
  }
  const tool = tools.get(name);
  if (tool === undefined) {
    return { kind: 'invalid', error: `Call ${stepNumber}: ${name} is not a tool.` };
  }
  const given = record?.args === undefined ? {} : asRecord({ value: record.args });
  if (given === null) {
    return { kind: 'invalid', error: `Call ${stepNumber}: args must be an object.` };
  }
  const extra = Object.keys(given).find((arg) => !tool.args.some((known) => known.name === arg));
  if (extra !== undefined) {
    return { kind: 'invalid', error: `Call ${stepNumber}: ${name} has no arg ${extra}.` };
  }
  const args: { [name: string]: VoicePlanArg } = {};
  for (const arg of tool.args) {
    const raw = Object.hasOwn(given, arg.name) ? given[arg.name] : undefined;
    if (raw === undefined && arg.isOptional) {
      continue;
    }
    if (raw === undefined) {
      return { kind: 'invalid', error: `Call ${stepNumber}: ${name} needs arg ${arg.name}.` };
    }
    const checked = validateArg({ arg, value: raw, stepNumber });
    const isRowOnly = tool.access === 'say' && arg.isOptional;
    if (checked.kind === 'invalid' && isRowOnly) {
      continue;
    }
    if (checked.kind === 'invalid') {
      return checked;
    }
    const isHandleOnly =
      (tool.access === 'look' || tool.access === 'say') && arg.shape === 'object';
    const isHandleValue = typeof checked.value === 'object' && 'handle' in checked.value;
    if (isHandleOnly && !isHandleValue && isRowOnly) {
      continue;
    }
    if (isHandleOnly && !isHandleValue) {
      return {
        kind: 'invalid',
        error: `Call ${stepNumber}: ${arg.name} must be a {"handle": "..."} that a look tool gave.`,
      };
    }
    args[arg.name] = checked.value;
  }
  const checkedIf = onlyIfOf({ value: record?.onlyIf, stepNumber });
  if (checkedIf.kind === 'invalid') {
    return checkedIf;
  }
  if (checkedIf.onlyIf !== null && tool.access !== 'do') {
    return { kind: 'invalid', error: `Call ${stepNumber}: only a do tool takes onlyIf.` };
  }
  const call: VoiceToolCall = {
    tool: name,
    args,
    ...(checkedIf.onlyIf === null ? {} : { onlyIf: checkedIf.onlyIf }),
  };
  return { kind: 'ok', call, tool };
};

const parsedJsonOf = ({ text }: Pick<Params, 'text'>): unknown => {
  try {
    return JSON.parse(extractJson({ raw: text }));
  } catch {
    return undefined;
  }
};

const trimmedTextOf = ({ value }: TextParams): string =>
  typeof value === 'string' ? value.trim() : '';

type LegacyParams = Pick<Params, 'tools' | 'doOffset'> & {
  readonly record: { readonly [key: string]: unknown };
};

const legacyOf = ({ record, tools, doOffset }: LegacyParams): VoiceTurnParsed | null => {
  const hasLegacy =
    record.steps !== undefined || record.clarify !== undefined || record.notUnderstood === true;
  if (!hasLegacy || record.calls !== undefined) {
    return null;
  }
  const steps = record.steps ?? [];
  if (!Array.isArray(steps)) {
    return { kind: 'invalid', error: 'steps must be a list.' };
  }
  if (steps.length === 0) {
    const question = trimmedTextOf({ value: record.clarify });
    return record.notUnderstood !== true && question !== ''
      ? { kind: 'clarify', question }
      : { kind: 'notUnderstood' };
  }
  return parseVoiceTurn({
    text: JSON.stringify({
      calls: steps.map((step: unknown) => {
        const entry = asRecord({ value: step });
        return { tool: entry?.command, args: entry?.args };
      }),
      final: true,
    }),
    tools,
    doOffset,
  });
};

type HeardPart = {
  readonly heard?: string;
};

const heardPartOf = ({ value }: TextParams): HeardPart => {
  const heard = trimmedTextOf({ value });
  return heard === '' || heard.length > VOICE_MEMORY_LIMITS.saidChars ? {} : { heard };
};

const SAY_TARGETS = ['target', 'target2', 'target3', 'target4', 'target5'] as const;

export const parseVoiceTurn = ({ text, tools, doOffset }: Params): VoiceTurnParsed => {
  const record = asRecord({ value: parsedJsonOf({ text }) });
  if (record === null) {
    return { kind: 'invalid', error: 'The answer was not one JSON object.' };
  }
  const legacy = legacyOf({ record, tools, doOffset });
  if (legacy !== null) {
    return legacy;
  }
  if (record.notForMe === true && record.calls === undefined) {
    return { kind: 'notForMe' };
  }
  const rawCalls = record.calls;
  if (!Array.isArray(rawCalls) || rawCalls.length === 0) {
    return { kind: 'invalid', error: 'Answer with {"calls":[...]} and at least one call.' };
  }
  if (rawCalls.length > VOICE_LOOP_LIMITS.calls) {
    return { kind: 'invalid', error: `A round has at most ${VOICE_LOOP_LIMITS.calls} calls.` };
  }
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const looks: Array<VoiceToolCall> = [];
  const dos: Array<VoiceToolCall> = [];
  const talk: Array<{ readonly call: VoiceToolCall; readonly tool: VoiceTool }> = [];
  for (const [index, value] of rawCalls.entries()) {
    const checked = checkCall({
      value,
      tools: byName,
      stepNumber:
        byName.get(String(asRecord({ value })?.tool))?.access === 'do'
          ? doOffset + dos.length + 1
          : index + 1,
    });
    if (checked.kind === 'invalid') {
      return checked;
    }
    if (checked.tool.access === 'look') {
      looks.push(checked.call);
    }
    if (checked.tool.access === 'do') {
      dos.push(checked.call);
    }
    if (checked.tool.access === 'ask' || checked.tool.access === 'say') {
      talk.push({ call: checked.call, tool: checked.tool });
    }
  }
  if (talk.length > 0 && (talk.length > 1 || looks.length + dos.length > 0)) {
    return { kind: 'invalid', error: 'ask and say go alone in a round.' };
  }
  const [only] = talk;
  if (only !== undefined && only.tool.access === 'ask') {
    const options = ['option1', 'option2', 'option3']
      .map((name) => only.call.args[name])
      .filter((value): value is string => typeof value === 'string');
    const question = only.call.args.question;
    return {
      kind: 'ask',
      question: typeof question === 'string' ? question : '',
      options,
      ...heardPartOf({ value: record.heard }),
    };
  }
  if (only !== undefined) {
    const spoken = only.call.args.text;
    const found = SAY_TARGETS.flatMap((name) => {
      const target = only.call.args[name];
      return typeof target === 'object' && 'handle' in target && isHandle({ value: target.handle })
        ? [target.handle]
        : [];
    });
    const targets = [...new Set(found)];
    if (typeof spoken === 'string' && isBareQuestion({ text: spoken })) {
      return {
        kind: 'clarify',
        question: spoken.trim(),
        ...(targets.length > 0 && { targets }),
      };
    }
    return {
      kind: 'say',
      text: typeof spoken === 'string' ? spoken : '',
      targets,
      ...heardPartOf({ value: record.heard }),
    };
  }
  return {
    kind: 'calls',
    looks,
    dos,
    isFinal: record.final === true,
    ...heardPartOf({ value: record.heard }),
  };
};
