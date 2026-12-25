import type { IsoDateTime, ProviderLimitWindow, ProviderLimits } from '@goodboy/types';
import { providerLimitsStatus, windowStatus } from './providerLimitsStatus';
import { claudeResetsAtOf } from './claudeResetsAtOf';

const LINE_RE =
  /^Current (session|week)(?:\s*\(([^)]+)\))?:\s*(\d+)%\s*used\s*[·-]\s*resets\s+(\S.*)$/i;

type LineParams = {
  readonly line: string;
  readonly nowMs: number;
};

const windowOf = ({ line, nowMs }: LineParams): ProviderLimitWindow | null => {
  const match = LINE_RE.exec(line.trim());
  if (match === null) {
    return null;
  }
  const [, span, scope, percentText, resetText] = match;
  const percent = Number(percentText);
  if (!Number.isFinite(percent)) {
    return null;
  }
  const normalizedScope = scope?.trim().toLowerCase() ?? null;
  const kind =
    span?.toLowerCase() === 'session'
      ? 'fiveHour'
      : normalizedScope === null || normalizedScope === 'all models'
        ? 'weekly'
        : 'weeklyModel';
  const model = kind === 'weeklyModel' ? (scope?.trim() ?? null) : null;
  const draft: ProviderLimitWindow = {
    kind,
    model,
    status: 'ok',
    usedFraction: Math.min(Math.max(percent / 100, 0), 1),
    resetsAt: resetText === undefined ? null : claudeResetsAtOf({ text: resetText, nowMs }),
  };
  return { ...draft, status: windowStatus({ window: draft }) };
};

type Params = {
  readonly text: string;
  readonly observedAt: IsoDateTime;
  readonly nowMs: number;
};

export const parseClaudeUsageText = ({
  text,
  observedAt,
  nowMs,
}: Params): ProviderLimits | null => {
  const windows = text
    .split('\n')
    .map((line) => windowOf({ line, nowMs }))
    .filter((window): window is ProviderLimitWindow => window !== null);
  if (windows.length === 0) {
    return null;
  }
  return {
    providerId: 'anthropic',
    plan: null,
    status: providerLimitsStatus({ windows }),
    windows,
    observedAt,
  };
};

type EnvelopeParams = {
  readonly raw: string;
};

export const claudeUsageResultTextOf = ({ raw }: EnvelopeParams): string | null => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) {
    return null;
  }
  const result: unknown = Reflect.get(parsed, 'result');
  return typeof result === 'string' ? result : null;
};

type ProbeOutputParams = {
  readonly raw: string;
  readonly observedAt: IsoDateTime;
  readonly nowMs: number;
};

export const parseClaudeUsageProbeOutput = ({
  raw,
  observedAt,
  nowMs,
}: ProbeOutputParams): ProviderLimits | null => {
  const resultText = claudeUsageResultTextOf({ raw });
  if (resultText === null) {
    return null;
  }
  return parseClaudeUsageText({ text: resultText, observedAt, nowMs });
};
