type Params = {
  readonly text: string;
};

type LineParams = {
  readonly line: string;
};

const ANSI_PATTERN = /\u001b\[[0-9;]*[A-Za-z]/g;

const NOISE_PATTERNS: ReadonlyArray<RegExp> = [
  /^\[?\d{4}-\d{2}-\d{2}[T ][\d:.]+(?:Z|[+-]\d{2}:?\d{2})?\]?\s+\[?(?:TRACE|DEBUG|INFO|WARN|WARNING|ERROR)\b/,
  /\brmcp\b/i,
  /\bmcp (?:server|client|startup|connector|tool)s?\b/i,
  /^mcp:/i,
  /mcp\w{0,40}::/i,
  /\bcodex_core::tools::/,
  /\bupdate available\b/i,
  /\bnew (?:version|release)\b.{0,80}\bavailable\b/i,
  /^npm (?:notice|warn)\b/i,
  /\bDeprecationWarning\b/,
  /\bExperimentalWarning\b/,
  /\bUse `node --trace-/,
  /^\[?warn(?:ing)?\]?:/i,
  /^provider exited without a response\b/,
  /^Reading (?:prompt|additional input) from stdin/i,
];

const isNoise = ({ line }: LineParams): boolean =>
  line === '' || NOISE_PATTERNS.some((pattern) => pattern.test(line));

export const withoutCliNoise = ({ text }: Params): string =>
  text
    .replace(ANSI_PATTERN, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => !isNoise({ line }))
    .join('\n');
