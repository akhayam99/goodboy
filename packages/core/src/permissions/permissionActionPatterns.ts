import type { PermissionRulePattern } from '@goodboy/types';
import { exactGrantText, WHOLE_INPUT } from './exactGrantText';
import { isPlainRuleText } from './isPlainRuleText';
import { rulePathOf } from './rulePathOf';
import { ruleRefusalOf } from './ruleRefusalOf';

type OwnToolParams = {
  readonly command: string;
};

const FILE_PATH_TOOLS: ReadonlySet<string> = new Set([
  'Edit',
  'Write',
  'MultiEdit',
  'NotebookEdit',
]);

const READ_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob']);

const RUNNER_COMMANDS: ReadonlySet<string> = new Set([
  'pnpm',
  'npm',
  'yarn',
  'npx',
  'bun',
  'deno',
  'cargo',
  'go',
  'git',
  'make',
  'docker',
  'python',
  'python3',
]);

const QUERY_BIN_TOKENS: ReadonlySet<string> = new Set(['"$GOODBOY_BIN"', '$GOODBOY_BIN']);

const QUERY_PREFIX_TOKENS = 4;

const isOwnTool = ({ command }: OwnToolParams): boolean =>
  QUERY_BIN_TOKENS.has(command.trim().split(/\s/, 1)[0] ?? '');

const CHAIN_OPERATORS: ReadonlyArray<string> = ['&&', '||', ';', '|'];

type StringFieldParams = {
  readonly input: unknown;
  readonly key: string;
};

const stringField = ({ input, key }: StringFieldParams): string | null => {
  if (input === null || typeof input !== 'object') {
    return null;
  }
  if (!(key in input)) {
    return null;
  }
  const value: unknown = Reflect.get(input, key);
  return typeof value === 'string' ? value : null;
};

export type ActionTarget = {
  readonly toolName: string;
  readonly input: unknown;
};

type InputOnly = {
  readonly input: unknown;
};

const commandOf = ({ input }: InputOnly): string => stringField({ input, key: 'command' }) ?? '';

const filePathOf = ({ input }: InputOnly): string => stringField({ input, key: 'file_path' }) ?? '';

type FirstSegmentParams = {
  readonly command: string;
};

const firstSegment = ({ command }: FirstSegmentParams): string => {
  let cut = command.trim();
  for (const operator of CHAIN_OPERATORS) {
    const idx = cut.indexOf(operator);
    if (idx !== -1) {
      cut = cut.slice(0, idx);
    }
  }
  return cut.trim();
};

export const commandPrefix = ({ command }: FirstSegmentParams): string => {
  const segment = firstSegment({ command });
  const tokens = segment.split(/\s+/).filter((token) => token.length > 0);
  const [first, second] = tokens;
  if (first === undefined) {
    return segment;
  }
  const queryTokens = tokens.slice(0, QUERY_PREFIX_TOKENS);
  if (
    QUERY_BIN_TOKENS.has(first) &&
    second === 'query' &&
    queryTokens.length === QUERY_PREFIX_TOKENS &&
    queryTokens.every((token) => !token.startsWith('-'))
  ) {
    return queryTokens.join(' ');
  }
  if (RUNNER_COMMANDS.has(first) && second !== undefined && !second.startsWith('-')) {
    return `${first} ${second}`;
  }
  return first;
};

export type ToolClass = 'shell' | 'edit' | 'read' | 'other';

type ToolNameParams = {
  readonly toolName: string;
};

export const toolClassOf = ({ toolName }: ToolNameParams): ToolClass => {
  if (toolName === 'Bash') {
    return 'shell';
  }
  if (FILE_PATH_TOOLS.has(toolName)) {
    return 'edit';
  }
  return READ_TOOLS.has(toolName) ? 'read' : 'other';
};

export const actionNounOf = ({ toolName }: ToolNameParams): string => {
  const toolClass = toolClassOf({ toolName });
  if (toolClass === 'shell') {
    return 'command';
  }
  return toolClass === 'other' ? 'call' : toolClass;
};

const pathFieldOf = ({ toolName, input }: ActionTarget): string =>
  toolName === 'Read' ? filePathOf({ input }) : (stringField({ input, key: 'path' }) ?? '');

type PathParams = {
  readonly path: string;
};

const trimmedSlashes = ({ path }: PathParams): string => {
  let end = path.length;
  while (end > 0 && path[end - 1] === '/') {
    end -= 1;
  }
  return path.slice(0, end);
};

const hasFileName = ({ path }: PathParams): boolean => {
  const name = path.slice(path.lastIndexOf('/') + 1);
  return name.lastIndexOf('.') > 0;
};

const parentFolderOf = ({ path }: PathParams): string => {
  const trimmed = trimmedSlashes({ path });
  return trimmed.slice(0, trimmed.lastIndexOf('/'));
};

const scopeText = ({ path }: PathParams): string => `//${path.slice(1)}`;

const readScopeOf = ({ toolName, input }: ActionTarget): string | null => {
  const path = rulePathOf({ path: pathFieldOf({ toolName, input }) });
  if (path === null) {
    return null;
  }
  if (toolName === 'Read') {
    const parent = parentFolderOf({ path });
    return parent === '' ? null : `${scopeText({ path: parent })}/**`;
  }
  const trimmed = trimmedSlashes({ path });
  if (trimmed === '') {
    return null;
  }
  const isFile = !path.endsWith('/') && toolName === 'Grep' && hasFileName({ path: trimmed });
  return isFile ? scopeText({ path: trimmed }) : `${scopeText({ path: trimmed })}/**`;
};

const NAMEABLE_TOOL = /^[\w-]+$/;

const wholeCallText = ({ toolName, input }: ActionTarget): string =>
  exactGrantText({ tool: toolName, field: WHOLE_INPUT, value: JSON.stringify(input) ?? 'null' });

export const oncePatternText = ({ toolName, input }: ActionTarget): string | null => {
  if (toolName === 'Read') {
    const path = filePathOf({ input });
    if (path === '') {
      return wholeCallText({ toolName, input });
    }
    const rulePath = rulePathOf({ path });
    if (!isPlainRuleText({ text: rulePath ?? path })) {
      return exactGrantText({ tool: toolName, field: 'file_path', value: path });
    }
    return `${toolName}(${rulePath === null ? path : `/${rulePath}`})`;
  }
  if (toolName === 'Grep' || toolName === 'Glob') {
    const scope = readScopeOf({ toolName, input });
    if (scope === null) {
      return wholeCallText({ toolName, input });
    }
    const path = pathFieldOf({ toolName, input });
    return isPlainRuleText({ text: rulePathOf({ path }) ?? path })
      ? `Read(${scope})`
      : exactGrantText({ tool: toolName, field: 'path', value: path });
  }
  if (toolName === 'Bash') {
    const command = commandOf({ input });
    if (command.trim() === '') {
      return null;
    }
    return isPlainRuleText({ text: command })
      ? `${toolName}(${command})`
      : exactGrantText({ tool: toolName, field: 'command', value: command });
  }
  if (FILE_PATH_TOOLS.has(toolName)) {
    const field = toolName === 'NotebookEdit' ? 'notebook_path' : 'file_path';
    const path = stringField({ input, key: field }) ?? '';
    return path === '' ? null : wholeCallText({ toolName, input });
  }
  return NAMEABLE_TOOL.test(toolName) ? wholeCallText({ toolName, input }) : toolName;
};

export type PrefixRule = {
  readonly pattern: PermissionRulePattern;
  readonly subject: string;
  readonly label: string;
  readonly sessionPattern: PermissionRulePattern;
  readonly sessionLabel: string;
  readonly isSavable: boolean;
  readonly isDeniable: boolean;
};

type ScopeParams = {
  readonly scope: string;
};

const shortFolderOf = ({ scope }: ScopeParams): string =>
  (scope.endsWith('/**') ? scope.slice(2, -3) : scope.slice(2))
    .split('/')
    .filter((segment) => segment !== '')
    .slice(-2)
    .join('/');

export const prefixRuleFor = ({ toolName, input }: ActionTarget): PrefixRule => {
  const toolClass = toolClassOf({ toolName });
  if (toolClass === 'shell') {
    const command = commandOf({ input });
    const prefix = commandPrefix({ command });
    const subject = `"${prefix.replaceAll('"', '')}"`;
    const pattern: PermissionRulePattern = { tool: 'Bash', argsMatcher: `${prefix} *` };
    const isPlain = prefix !== '' && isPlainRuleText({ text: prefix });
    return {
      pattern,
      subject,
      label: `Always allow ${subject}`,
      sessionPattern: { tool: 'Bash' },
      sessionLabel: 'Allow all commands in this session',
      isSavable: isPlain && ruleRefusalOf({ pattern, decision: 'allow' }) === null,
      isDeniable: isPlain && !isOwnTool({ command }),
    };
  }
  if (toolClass === 'read') {
    const scope = readScopeOf({ toolName, input });
    const pattern: PermissionRulePattern =
      scope === null ? { tool: toolName } : { tool: 'Read', argsMatcher: scope };
    const subject = scope === null ? 'reads' : `reads in ${shortFolderOf({ scope })}`;
    const isPlain =
      scope === null ||
      isPlainRuleText({ text: scope.endsWith('/**') ? scope.slice(0, -3) : scope });
    return {
      pattern,
      subject,
      label: `Always allow ${subject}`,
      sessionPattern: pattern,
      sessionLabel: `Allow ${subject} in this session`,
      isSavable: isPlain,
      isDeniable: isPlain,
    };
  }
  if (toolClass === 'edit') {
    return {
      pattern: { tool: toolName },
      subject: 'edits',
      label: 'Always allow edits',
      sessionPattern: { tool: toolName },
      sessionLabel: 'Allow all edits in this session',
      isSavable: true,
      isDeniable: true,
    };
  }
  return {
    pattern: { tool: toolName },
    subject: toolName,
    label: `Always allow ${toolName}`,
    sessionPattern: { tool: toolName },
    sessionLabel: `Allow ${toolName} in this session`,
    isSavable: true,
    isDeniable: true,
  };
};

export const isFilePathTool = ({ toolName }: { readonly toolName: string }): boolean =>
  FILE_PATH_TOOLS.has(toolName);
