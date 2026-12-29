import type { PermissionRulePattern } from '@goodboy/types';
import { askedCommandOf } from './askedCommandOf';
import { commandToolOf, type CommandTool } from './commandToolOf';
import { editFieldOf } from './editFieldOf';
import { exactGrantText, WHOLE_INPUT } from './exactGrantText';
import { isPlainPowerShell } from './isPlainPowerShell';
import { isPlainRuleText } from './isPlainRuleText';
import { ownToolTokenOf } from './ownToolTokenOf';
import { rulePathOf } from './rulePathOf';
import { ruleRefusalOf } from './ruleRefusalOf';
import { shellCommandsOf, type ShellCommand } from './shellCommandsOf';
import { withoutProgramEnding } from './withoutProgramEnding';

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

const QUERY_PREFIX_TOKENS = 4;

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
  readonly isWindows?: boolean;
};

type InputOnly = {
  readonly input: unknown;
};

const filePathOf = ({ input }: InputOnly): string => stringField({ input, key: 'file_path' }) ?? '';

type WordParams = {
  readonly word: string;
  readonly isWindows: boolean;
};

const isRunner = ({ word, isWindows }: WordParams): boolean =>
  RUNNER_COMMANDS.has(isWindows ? withoutProgramEnding({ name: word }).toLowerCase() : word);

type TextParams = {
  readonly text: string;
  readonly isWindows: boolean;
};

const prefixOf = ({ text, isWindows }: TextParams): string => {
  const tokens = text.split(/\s+/).filter((token) => token.length > 0);
  const [first, second] = tokens;
  if (first === undefined) {
    return '';
  }
  const queryTokens = tokens.slice(0, QUERY_PREFIX_TOKENS);
  if (
    ownToolTokenOf({ command: text, isWindows }) !== null &&
    second === 'query' &&
    queryTokens.length === QUERY_PREFIX_TOKENS &&
    queryTokens.every((token) => !token.startsWith('-'))
  ) {
    return queryTokens.join(' ');
  }
  if (isRunner({ word: first, isWindows }) && second !== undefined && !second.startsWith('-')) {
    return `${first} ${second}`;
  }
  return first;
};

type CommandParams = {
  readonly command: string;
};

const CHAIN_OPERATORS: ReadonlyArray<string> = ['&&', '||', ';', '|'];

const firstSegment = ({ command }: CommandParams): string => {
  let cut = command.trim();
  for (const operator of CHAIN_OPERATORS) {
    const idx = cut.indexOf(operator);
    if (idx !== -1) {
      cut = cut.slice(0, idx);
    }
  }
  return cut.trim();
};

const firstCommandOf = ({ command }: CommandParams): ShellCommand | undefined =>
  shellCommandsOf({ command: command.trim() })[0];

type SystemCommandParams = CommandParams & {
  readonly isWindows?: boolean;
};

export const commandPrefix = ({ command, isWindows = false }: SystemCommandParams): string => {
  const text = isWindows ? (firstCommandOf({ command })?.head ?? '') : firstSegment({ command });
  return prefixOf({ text, isWindows });
};

const isCutByRedirect = ({ command }: CommandParams): boolean => {
  const text = firstCommandOf({ command })?.text ?? '';
  return prefixOf({ text, isWindows: true }) !== commandPrefix({ command, isWindows: true });
};

export type ToolClass = 'shell' | 'edit' | 'read' | 'other';

type ToolNameParams = {
  readonly toolName: string;
};

type ToolParams = ToolNameParams & {
  readonly isWindows?: boolean;
};

export const toolClassOf = ({ toolName, isWindows = false }: ToolParams): ToolClass => {
  if (commandToolOf({ toolName, isWindows }) !== null) {
    return 'shell';
  }
  if (editFieldOf({ toolName }) !== null) {
    return 'edit';
  }
  return READ_TOOLS.has(toolName) ? 'read' : 'other';
};

export const actionNounOf = ({ toolName, isWindows = false }: ToolParams): string => {
  const toolClass = toolClassOf({ toolName, isWindows });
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

const DRIVE_FOLDER = /^\/[a-z]$/i;

type SystemPathParams = PathParams & {
  readonly isWindows: boolean;
};

const isWholeDisk = ({ path, isWindows }: SystemPathParams): boolean =>
  path === '' || (isWindows && DRIVE_FOLDER.test(path));

const scopeText = ({ path }: PathParams): string => `//${path.slice(1)}`;

const readScopeOf = ({ toolName, input, isWindows = false }: ActionTarget): string | null => {
  const path = rulePathOf({ path: pathFieldOf({ toolName, input }), isWindows });
  if (path === null) {
    return null;
  }
  if (toolName === 'Read') {
    const parent = parentFolderOf({ path });
    return isWholeDisk({ path: parent, isWindows }) ? null : `${scopeText({ path: parent })}/**`;
  }
  const trimmed = trimmedSlashes({ path });
  if (isWholeDisk({ path: trimmed, isWindows })) {
    return null;
  }
  const isFile = !path.endsWith('/') && toolName === 'Grep' && hasFileName({ path: trimmed });
  return isFile ? scopeText({ path: trimmed }) : `${scopeText({ path: trimmed })}/**`;
};

const hasEditPath = ({ toolName, input }: ActionTarget): boolean => {
  const field = editFieldOf({ toolName });
  return field !== null && (stringField({ input, key: field }) ?? '') !== '';
};

const NAMEABLE_TOOL = /^[\w-]+$/;

const wholeCallText = ({ toolName, input }: ActionTarget): string =>
  exactGrantText({ tool: toolName, field: WHOLE_INPUT, value: JSON.stringify(input) ?? 'null' });

const placelessReadText = ({ toolName, input, isWindows = false }: ActionTarget): string =>
  isWindows ? wholeCallText({ toolName, input }) : toolName;

export const oncePatternText = ({
  toolName,
  input,
  isWindows = false,
}: ActionTarget): string | null => {
  if (toolName === 'Read') {
    const path = filePathOf({ input });
    if (path === '') {
      return placelessReadText({ toolName, input, isWindows });
    }
    const rulePath = rulePathOf({ path, isWindows });
    const ruleText = rulePath === null ? path : `/${rulePath}`;
    return isPlainRuleText({ text: ruleText }) && (rulePath !== null || !isWindows)
      ? `${toolName}(${ruleText})`
      : exactGrantText({ tool: toolName, field: 'file_path', value: path });
  }
  if (toolName === 'Grep' || toolName === 'Glob') {
    const scope = readScopeOf({ toolName, input, isWindows });
    if (scope === null) {
      return placelessReadText({ toolName, input, isWindows });
    }
    const path = pathFieldOf({ toolName, input });
    return isPlainRuleText({ text: rulePathOf({ path, isWindows }) ?? path })
      ? `Read(${scope})`
      : exactGrantText({ tool: toolName, field: 'path', value: path });
  }
  const tool = commandToolOf({ toolName, isWindows });
  if (tool !== null) {
    const command = askedCommandOf({ toolName, input, isWindows }) ?? '';
    if (command.trim() === '') {
      return null;
    }
    return tool.shell === 'bash' && isPlainRuleText({ text: command })
      ? `${tool.name}(${command})`
      : exactGrantText({ tool: tool.name, field: tool.field, value: command });
  }
  if (editFieldOf({ toolName }) !== null) {
    return hasEditPath({ toolName, input }) ? wholeCallText({ toolName, input }) : null;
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

type ShellRuleParams = CommandParams & {
  readonly tool: CommandTool;
  readonly prefix: string;
};

const canSaveOnWindows = ({ command, tool, prefix }: ShellRuleParams): boolean => {
  const isOwnToolWithoutVerb =
    ownToolTokenOf({ command: prefix, isWindows: true }) !== null && !prefix.includes(' ');
  const isRead = tool.shell === 'bash' || isPlainPowerShell({ command });
  return isRead && !isOwnToolWithoutVerb && !isCutByRedirect({ command });
};

export const prefixRuleFor = ({ toolName, input, isWindows = false }: ActionTarget): PrefixRule => {
  const tool = commandToolOf({ toolName, isWindows });
  if (tool !== null) {
    const command = askedCommandOf({ toolName, input, isWindows }) ?? '';
    const prefix = commandPrefix({ command, isWindows });
    const subject = `"${prefix.replaceAll('"', '')}"`;
    const pattern: PermissionRulePattern = { tool: tool.name, argsMatcher: `${prefix} *` };
    const isPlain = prefix !== '' && isPlainRuleText({ text: prefix });
    const isClear = !isWindows || canSaveOnWindows({ command, tool, prefix });
    const ownText = isWindows ? prefix : command;
    return {
      pattern,
      subject,
      label: `Always allow ${subject}`,
      sessionPattern: isWindows && command.trim() === '' ? pattern : { tool: tool.name },
      sessionLabel: 'Allow all commands in this session',
      isSavable:
        isPlain && isClear && ruleRefusalOf({ pattern, decision: 'allow', isWindows }) === null,
      isDeniable: isPlain && ownToolTokenOf({ command: ownText, isWindows }) === null,
    };
  }
  const toolClass = toolClassOf({ toolName, isWindows });
  if (toolClass === 'read') {
    const scope = readScopeOf({ toolName, input, isWindows });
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
      isSavable: isPlain && (scope !== null || !isWindows),
      isDeniable: isPlain,
    };
  }
  if (toolClass === 'edit') {
    const pattern: PermissionRulePattern = { tool: toolName };
    const isSavable = !isWindows || hasEditPath({ toolName, input });
    return {
      pattern,
      subject: 'edits',
      label: 'Always allow edits',
      sessionPattern: isSavable ? { tool: toolName } : pattern,
      sessionLabel: 'Allow all edits in this session',
      isSavable,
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

export const isFilePathTool = ({ toolName }: ToolNameParams): boolean =>
  editFieldOf({ toolName }) !== null;
