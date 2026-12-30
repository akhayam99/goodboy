import type { PermissionRulePattern } from '@goodboy/types';
import { askedCommandOf } from './askedCommandOf';
import { commandToolOf } from './commandToolOf';
import { compiledToolMatcher } from './matcher';
import { programNamesOf } from './programNamesOf';
import { shellCommandsOf } from './shellCommandsOf';

type Params = {
  readonly pattern: PermissionRulePattern;
  readonly toolName: string;
  readonly input: unknown;
};

type CommandParams = {
  readonly command: string;
};

const STARS = /\*+/g;

const textsOf = ({ command }: CommandParams): ReadonlyArray<string> => [
  command,
  ...shellCommandsOf({ command })
    .flatMap(({ text, words, program }) => [
      text,
      words,
      ...programNamesOf({ word: program }).map((name) => `${name}${words.slice(program.length)}`),
    ])
    .filter((text) => text !== '')
    .flatMap((text) => [text, `${text} `]),
];

export const holdsCommand = ({ pattern, toolName, input }: Params): boolean => {
  const tool = commandToolOf({ toolName, isWindows: true });
  if (tool === null || commandToolOf({ toolName: pattern.tool, isWindows: true }) === null) {
    return false;
  }
  const argsMatcher = (pattern.argsMatcher ?? '').replaceAll(STARS, '**');
  const { matches } = compiledToolMatcher({
    pattern: { tool: toolName, argsMatcher },
    isWindows: true,
  });
  return textsOf({ command: askedCommandOf({ toolName, input, isWindows: true }) ?? '' }).some(
    (text) => matches({ toolName, input: { [tool.field]: text } }),
  );
};
