import { READ_ONLY_UNHELD_REASONS } from './READ_ONLY_UNHELD_REASONS';
import { httpStatusesOf } from './httpStatusesOf';
import { parseUsageLimitResetAt } from './parseUsageLimitResetAt';
import type { ModelUnavailableAction, ProviderErrorClassification } from './types';
import { withoutCliNoise } from './withoutCliNoise';

type ModelUnavailablePattern = {
  readonly pattern: RegExp;
  readonly action: ModelUnavailableAction;
  readonly isAccountWide?: boolean;
};

type Params = {
  readonly message: string;
};

const AUTH_ERROR_PATTERNS = [
  /not authenticated/i,
  /not logged in/i,
  /auth required/i,
  /authentication required/i,
  /please log in/i,
  /please sign in/i,
  /unauthenticated/i,
  /unauthorized/i,
  /login required/i,
  /not signed in/i,
  /please run \/login/i,
  /\boauth token (?:expired|revoked)/i,
  /\binvalid api key\b/i,
  /\bprovider ?auth ?error\b/i,
];

const MODEL_NOT_AVAILABLE_PATTERNS = [
  {
    pattern: /The model "([^"]+)" requires Max Mode to be enabled/i,
    action: 'enable_max_mode',
  },
  {
    pattern: /The '([^']+)' model is not supported when using Codex with a ChatGPT account/i,
    action: 'choose_supported_model',
    isAccountWide: true,
  },
  {
    pattern: /\bmodel ["']?([^\s"']+)["']? is not available with this [a-z]+ account/i,
    action: 'choose_supported_model',
  },
  {
    pattern: /There['’]s an issue with the selected model \(([^\s()]+)\)/i,
    action: 'choose_supported_model',
  },
  {
    pattern: /\b(Claude [a-z]+) is not available with the Claude [a-z]+ plan/i,
    action: 'choose_supported_model',
  },
  {
    pattern: /\bModel "([^"]+)" from --model flag is not available/i,
    action: 'choose_supported_model',
  },
  {
    pattern: /\bThe model "([^"]+)" is not available for this account/i,
    action: 'choose_supported_model',
  },
] satisfies ReadonlyArray<ModelUnavailablePattern>;

const READ_ONLY_UNHELD_PATTERN = /\bread_only_unheld:([a-z_]+)/;

const CLI_TOO_OLD_PATTERN =
  /(\d+(?:\.\d+)+) does not support this model; version (\d+(?:\.\d+)+) or newer is required/i;

const NEWER_CLI_PATTERN = /\brequires a newer version of [a-z]+/i;

const TIMEOUT_PATTERNS = [
  /went quiet for too long/i,
  /\bvoice call timed out/i,
  /\b(?:generation|summarization) timed out/i,
];

const CONTEXT_FULL_PATTERNS = [
  /\bprompt is too long\b/i,
  /\bcontext (?:window )?limit reached\b/i,
  /\bcontext_length_exceeded\b/i,
  /\bexceeds the context window\b/i,
  /\bran out of room in the model['’]s context window\b/i,
  /\bmaximum context length is \d/i,
  /\bexceeded model token limit\b/i,
];

const USAGE_LIMIT_PATTERNS = [
  /usage limit/i,
  /\b5-hour limit reached\b/i,
  /\bhit your (?:\w+ ){0,3}limit\b/i,
  /\bout of extra usage\b/i,
  /\bquota exceeded\. check your plan\b/i,
];

const OUT_OF_CREDIT_PATTERN = /\bcredit balance is too low\b/i;

const RATE_LIMIT_PATTERNS = [
  /rate.?limit/i,
  /quota exceeded/i,
  /exceeded your quota/i,
  /(?<!\bmodel )token limit/i,
  /(?<!\b(?:context|context window|thread) )limit reached/i,
  /too many requests/i,
  /\bresource_exhausted\b/i,
];

const UNREACHABLE_PATTERNS = [
  /ECONNREFUSED/,
  /ENOTFOUND/,
  /ETIMEDOUT/,
  /EAI_AGAIN/,
  /getaddrinfo/i,
  /socket hang up/i,
  /network error/i,
  /connection refused/i,
  /bad gateway/i,
  /service unavailable/i,
  /gateway timeout/i,
  /timed out/i,
  /waiting for network/i,
  /error sending request/i,
  /stream disconnected before completion/i,
  /unable to connect to api/i,
];

const UNREACHABLE_STATUSES = [502, 503, 504];

export const classifyProviderError = ({ message: said }: Params): ProviderErrorClassification => {
  const message = withoutCliNoise({ text: said });
  const unheld = READ_ONLY_UNHELD_PATTERN.exec(message)?.[1];
  if (unheld !== undefined) {
    return {
      kind: 'read_only_unheld',
      reason: READ_ONLY_UNHELD_REASONS.find((reason) => reason === unheld) ?? null,
    };
  }
  const statuses = httpStatusesOf({ message });
  if (statuses.has(401) || AUTH_ERROR_PATTERNS.some((pattern) => pattern.test(message))) {
    return { kind: 'authentication' };
  }

  for (const entry of MODEL_NOT_AVAILABLE_PATTERNS) {
    const match = entry.pattern.exec(message);
    const model = match?.[1];
    if (model != null && model !== '') {
      return {
        kind: 'model_not_available',
        model,
        action: entry.action,
        ...(entry.isAccountWide === true && { isAccountWide: true }),
      };
    }
  }

  const cliTooOld = CLI_TOO_OLD_PATTERN.exec(message);
  const installedVersion = cliTooOld?.[1];
  const requiredVersion = cliTooOld?.[2];
  if (installedVersion != null && requiredVersion != null) {
    return { kind: 'cli_too_old', installedVersion, requiredVersion };
  }

  if (NEWER_CLI_PATTERN.test(message)) {
    return { kind: 'cli_too_old', installedVersion: null, requiredVersion: null };
  }

  if (TIMEOUT_PATTERNS.some((pattern) => pattern.test(message))) {
    return { kind: 'timeout' };
  }

  if (CONTEXT_FULL_PATTERNS.some((pattern) => pattern.test(message))) {
    return { kind: 'context_full' };
  }

  if (OUT_OF_CREDIT_PATTERN.test(message)) {
    return { kind: 'usage_limit', isOutOfCredit: true };
  }

  if (USAGE_LIMIT_PATTERNS.some((pattern) => pattern.test(message))) {
    const resetAtMs = parseUsageLimitResetAt({ message });
    return {
      kind: 'usage_limit',
      ...(resetAtMs !== null && { resetAtMs }),
    };
  }

  if (statuses.has(429) || RATE_LIMIT_PATTERNS.some((pattern) => pattern.test(message))) {
    return { kind: 'rate_limit' };
  }

  if (
    UNREACHABLE_STATUSES.some((status) => statuses.has(status)) ||
    UNREACHABLE_PATTERNS.some((pattern) => pattern.test(message))
  ) {
    return { kind: 'unreachable' };
  }

  return { kind: 'other' };
};
