import type { PermissionRulePattern } from '@goodboy/types';
import { askedCommandOf } from './askedCommandOf';
import { askedPathOf } from './askedPathOf';
import { commandToolOf } from './commandToolOf';
import { editFieldOf } from './editFieldOf';
import { rulePathOf } from './rulePathOf';

type MatchParams = {
  readonly toolName: string;
  readonly input: unknown;
};

export type ToolMatcher = {
  readonly matches: (params: MatchParams) => boolean;
};

const SEGMENT_STOPS: ReadonlySet<string> = new Set([':', '/', ';', '&', '|', '`', '\n', '\r']);

type GlobToken =
  | { readonly kind: 'literal'; readonly ch: string }
  | { readonly kind: 'segment' }
  | { readonly kind: 'any' };

type GlobParams = {
  readonly glob: string;
};

const tokenizeGlob = ({ glob }: GlobParams): ReadonlyArray<GlobToken> => {
  const tokens: Array<GlobToken> = [];
  let i = 0;
  while (i < glob.length) {
    const ch = glob[i] ?? '';
    if (ch === '*' && glob[i + 1] === '*') {
      tokens.push({ kind: 'any' });
      i += 2;
      continue;
    }
    if (ch === '*') {
      tokens.push({ kind: 'segment' });
      i += 1;
      continue;
    }
    tokens.push({ kind: 'literal', ch });
    i += 1;
  }
  return tokens;
};

type StepParams = {
  readonly reach: Uint8Array;
  readonly text: string;
};

type LiteralStepParams = StepParams & {
  readonly ch: string;
};

const stepLiteral = ({ reach, text, ch }: LiteralStepParams): Uint8Array => {
  const next = new Uint8Array(text.length + 1);
  for (let i = 0; i < text.length; i += 1) {
    if (reach[i] === 1 && text[i] === ch) {
      next[i + 1] = 1;
    }
  }
  return next;
};

type StarStepParams = StepParams & {
  readonly isDeep: boolean;
};

const stepStar = ({ reach, text, isDeep }: StarStepParams): Uint8Array => {
  const next = new Uint8Array(text.length + 1);
  next[0] = reach[0] ?? 0;
  for (let i = 1; i <= text.length; i += 1) {
    const canCross = isDeep || !SEGMENT_STOPS.has(text[i - 1] ?? '');
    next[i] = reach[i] === 1 || (next[i - 1] === 1 && canCross) ? 1 : 0;
  }
  return next;
};

type GlobTestParams = {
  readonly tokens: ReadonlyArray<GlobToken>;
  readonly text: string;
};

const globTest = ({ tokens, text }: GlobTestParams): boolean => {
  let reach: Uint8Array = new Uint8Array(text.length + 1);
  reach[0] = 1;
  for (const token of tokens) {
    reach =
      token.kind === 'literal'
        ? stepLiteral({ reach, text, ch: token.ch })
        : stepStar({ reach, text, isDeep: token.kind === 'any' });
  }
  return reach[text.length] === 1;
};

type FieldParams = {
  readonly input: object;
  readonly key: string;
};

const stringField = ({ input, key }: FieldParams): string | null => {
  const value: unknown = Reflect.get(input, key);
  return typeof value === 'string' ? value : null;
};

type SystemMatchParams = MatchParams & {
  readonly isWindows: boolean;
};

const stringifyInput = ({ toolName, input, isWindows }: SystemMatchParams): string => {
  if (input === null || input === undefined) {
    return '';
  }
  if (typeof input !== 'object') {
    return JSON.stringify(input);
  }
  const text =
    editFieldOf({ toolName }) === null
      ? askedCommandOf({ toolName, input, isWindows })
      : stringField({ input, key: 'file_path' });
  return text ?? JSON.stringify(input);
};

const READ_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob']);

type PathGlob = {
  readonly exact: ReadonlyArray<GlobToken>;
  readonly folded: ReadonlyArray<GlobToken>;
};

const pathGlobOf = ({ glob }: GlobParams): PathGlob => ({
  exact: tokenizeGlob({ glob }),
  folded: tokenizeGlob({ glob: glob.toLowerCase() }),
});

type PathGlobTestParams = {
  readonly pathGlob: PathGlob;
  readonly text: string;
  readonly isFolded: boolean;
};

const pathGlobTest = ({ pathGlob, text, isFolded }: PathGlobTestParams): boolean =>
  isFolded
    ? globTest({ tokens: pathGlob.folded, text: text.toLowerCase() })
    : globTest({ tokens: pathGlob.exact, text });

const SLASHED_DRIVE = /^\/[a-z](?:\/|$)/i;

type CaseParams = {
  readonly path: string;
  readonly isWindows: boolean;
};

const isCaseIgnored = ({ path, isWindows }: CaseParams): boolean =>
  isWindows && (!path.startsWith('/') || SLASHED_DRIVE.test(path));

type SystemGlobParams = GlobParams & {
  readonly isWindows: boolean;
};

const placeInRuleOf = ({ glob, isWindows }: SystemGlobParams): string | null =>
  rulePathOf({ path: glob.startsWith('//') ? glob.slice(1) : glob, isWindows });

const readMatcherOf = ({ glob, isWindows }: SystemGlobParams): ToolMatcher => {
  const isOfTheProject = glob.startsWith('/') && !glob.startsWith('//');
  const place = isOfTheProject ? null : placeInRuleOf({ glob, isWindows });
  const pathGlob = pathGlobOf({ glob: place === null ? glob : `/${place}` });
  return {
    matches: ({ toolName, input }) => {
      const path = READ_TOOLS.has(toolName) ? askedPathOf({ toolName, input }) : null;
      const rulePath = path === null ? null : rulePathOf({ path, isWindows });
      if (path === null || rulePath === null) {
        return false;
      }
      const isFolded = isCaseIgnored({ path, isWindows });
      const text = `/${rulePath}`;
      return (
        pathGlobTest({ pathGlob, text, isFolded }) ||
        pathGlobTest({ pathGlob, text: `${text}/`, isFolded })
      );
    },
  };
};

type EditMatcherParams = GlobParams & {
  readonly tool: string;
};

const windowsEditMatcherOf = ({ tool, glob }: EditMatcherParams): ToolMatcher => {
  const isWindows = true;
  const pathGlob = pathGlobOf({ glob: placeInRuleOf({ glob, isWindows }) ?? glob });
  return {
    matches: ({ toolName, input }) => {
      if (toolName !== tool) {
        return false;
      }
      const path = askedPathOf({ toolName, input });
      const rulePath = path === null ? null : rulePathOf({ path, isWindows });
      if (path === null || rulePath === null) {
        const text = path ?? stringifyInput({ toolName, input, isWindows });
        return pathGlobTest({ pathGlob, text, isFolded: false });
      }
      return pathGlobTest({
        pathGlob,
        text: rulePath,
        isFolded: isCaseIgnored({ path, isWindows }),
      });
    },
  };
};

type PatternTextParams = {
  readonly pattern: string;
  readonly isWindows?: boolean;
};

export const parseToolPattern = ({
  pattern,
  isWindows = false,
}: PatternTextParams): ToolMatcher => {
  const parenIdx = pattern.indexOf('(');
  if (parenIdx === -1) {
    const tool = pattern.trim();
    if (tool === '*') {
      return { matches: () => true };
    }
    return { matches: ({ toolName }) => toolName === tool };
  }
  const tool = pattern.slice(0, parenIdx).trim();
  const glob = pattern.slice(parenIdx + 1, pattern.lastIndexOf(')'));
  if (tool === 'Read') {
    return readMatcherOf({ glob, isWindows });
  }
  if (isWindows && editFieldOf({ toolName: tool }) !== null) {
    return windowsEditMatcherOf({ tool, glob });
  }
  const isFolded = commandToolOf({ toolName: tool, isWindows })?.shell === 'powershell';
  const tokens = tokenizeGlob({ glob: isFolded ? glob.toLowerCase() : glob });
  return {
    matches: ({ toolName, input }) => {
      if (toolName !== tool) {
        return false;
      }
      const text = stringifyInput({ toolName, input, isWindows });
      return globTest({ tokens, text: isFolded ? text.toLowerCase() : text });
    },
  };
};

type RulePatternParams = {
  readonly pattern: PermissionRulePattern;
};

export const formatToolPattern = ({ pattern }: RulePatternParams): string => {
  if (pattern.argsMatcher == null || pattern.argsMatcher === '') {
    return pattern.tool;
  }
  return `${pattern.tool}(${pattern.argsMatcher})`;
};

const COMPILED_MATCHERS = new Map<string, ToolMatcher>();

const COMPILED_WINDOWS_MATCHERS = new Map<string, ToolMatcher>();

type CompiledParams = RulePatternParams & {
  readonly isWindows?: boolean;
};

export const compiledToolMatcher = ({
  pattern,
  isWindows = false,
}: CompiledParams): ToolMatcher => {
  const compiled = isWindows ? COMPILED_WINDOWS_MATCHERS : COMPILED_MATCHERS;
  const formatted = formatToolPattern({ pattern });
  const cached = compiled.get(formatted);
  if (cached !== undefined) {
    return cached;
  }
  const matcher = parseToolPattern({ pattern: formatted, isWindows });
  compiled.set(formatted, matcher);
  return matcher;
};
