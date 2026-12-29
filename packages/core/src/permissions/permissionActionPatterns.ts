import type { PermissionRulePattern } from '@goodboy/types';
import { askedCommandOf } from './askedCommandOf';
import { commandToolOf } from './commandToolOf';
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
};

type InputOnly = {
  readonly input: unknown;
};

const filePathOf = ({ input }: InputOnly): string => stringField({ input, key: 'file_path' }) ?? '';

type WordParams = {
  readonly word: string;
};

const isRunner = ({ word }: WordParams): boolean =>
  RUNNER_COMMANDS.has(withoutProgramEnding({ name: word }).toLowerCase());

type TextParams = {
  readonly text: string;
};

const prefixOf = ({ text }: TextParams): string => {
  const tokens = text.split(/\s+/).filter((token) => token.length > 0);
  const [first, second] = tokens;
  if (first === undefined) {
    return '';
  }
  const queryTokens = tokens.slice(0, QUERY_PREFIX_TOKENS);
  if (
    ownToolTokenOf({ command: text }) !== null &&
    second === 'query' &&
    queryTokens.length === QUERY_PREFIX_TOKENS &&
    queryTokens.every((token) => !token.startsWith('-'))
  ) {
    return queryTokens.join(' ');
  }
  if (isRunner({ word: first }) && second !== undefined && !second.startsWith('-')) {
    return `${first} ${second}`;
  }
  return first;
};

type CommandParams = {
  readonly command: string;
};

const firstCommandOf = ({ command }: CommandParams): ShellCommand | undefined =>
  shellCommandsOf({ command: command.trim() })[0];

export const commandPrefix = ({ command }: CommandParams): string =>
  prefixOf({ text: firstCommandOf({ command })?.head ?? '' });

const isCutByRedirect = ({ command }: CommandParams): boolean =>
  prefixOf({ text: firstCommandOf({ command })?.text ?? '' }) !== commandPrefix({ command });

export type ToolClass = 'shell' | 'edit' | 'read' | 'other';

type ToolNameParams = {
  readonly toolName: string;
};

export const toolClassOf = ({ toolName }: ToolNameParams): ToolClass => {
  if (commandToolOf({ toolName }) !== null) {
    return 'shell';
  }
  if (editFieldOf({ toolName }) !== null) {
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

const DRIVE_FOLDER = /^\/[a-z]$/i;

const isWholeDisk = ({ path }: PathParams): boolean => path === '' || DRIVE_FOLDER.test(path);

const scopeText = ({ path }: PathParams): string => `//${path.slice(1)}`;

const readScopeOf = ({ toolName, input }: ActionTarget): string | null => {
  const path = rulePathOf({ path: pathFieldOf({ toolName, input }) });
  if (path === null) {
    return null;
  }
  if (toolName === 'Read') {
    const parent = parentFolderOf({ path });
    return isWholeDisk({ path: parent }) ? null : `${scopeText({ path: parent })}/**`;
  }
  const trimmed = trimmedSlashes({ path });
  if (isWholeDisk({ path: trimmed })) {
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

export const oncePatternText = ({ toolName, input }: ActionTarget): string | null => {
  if (toolName === 'Read') {
    const path = filePathOf({ input });
    if (path === '') {
      return wholeCallText({ toolName, input });
    }
    const rulePath = rulePathOf({ path });
    return rulePath !== null && isPlainRuleText({ text: rulePath })
      ? `${toolName}(/${rulePath})`
      : exactGrantText({ tool: toolName, field: 'file_path', value: path });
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
  const tool = commandToolOf({ toolName });
  if (tool !== null) {
    const command = askedCommandOf({ toolName, input }) ?? '';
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

export const prefixRuleFor = ({ toolName, input }: ActionTarget): PrefixRule => {
  const tool = commandToolOf({ toolName });
  if (tool !== null) {
    const command = askedCommandOf({ toolName, input }) ?? '';
    const prefix = commandPrefix({ command });
    const subject = `"${prefix.replaceAll('"', '')}"`;
    const pattern: PermissionRulePattern = { tool: tool.name, argsMatcher: `${prefix} *` };
    const isPlain = prefix !== '' && isPlainRuleText({ text: prefix });
    const isClear =
      !isCutByRedirect({ command }) && (tool.shell === 'bash' || isPlainPowerShell({ command }));
    return {
      pattern,
      subject,
      label: `Always allow ${subject}`,
      sessionPattern: command.trim() === '' ? pattern : { tool: tool.name },
      sessionLabel: 'Allow all commands in this session',
      isSavable: isPlain && isClear && ruleRefusalOf({ pattern, decision: 'allow' }) === null,
      isDeniable: isPlain && ownToolTokenOf({ command: prefix }) === null,
    };
  }
  const toolClass = toolClassOf({ toolName });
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
      isSavable: scope !== null && isPlain,
      isDeniable: isPlain,
    };
  }
  if (toolClass === 'edit') {
    const pattern: PermissionRulePattern = { tool: toolName };
    const isSavable = hasEditPath({ toolName, input });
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
