import { exactGrantOf } from './exactGrantOf';
import { WHOLE_INPUT } from './exactGrantText';
import {
  oncePatternText,
  prefixRuleFor,
  toolClassOf,
  type ActionTarget,
} from './permissionActionPatterns';

export type OnceReach = 'call' | 'turn';

export type OnceLimits = Readonly<{
  isReadOnly: boolean;
  isNameOnly: boolean;
}>;

type Params = ActionTarget & {
  readonly limits: OnceLimits;
};

export type OnceWords = Readonly<{
  isForTurn: boolean;
  subject: string;
  allowLabel: string;
}>;

const FOLDER_READ_END = '/**)';

const SUBJECT_LIMIT = 48;

export const ALLOW_ONCE_LABEL = 'Allow and continue';

export const NO_ONCE_LIMITS: OnceLimits = { isReadOnly: false, isNameOnly: false };

export const onceReachOf = ({ toolName, input, limits }: Params): OnceReach => {
  if (limits.isNameOnly) {
    return 'turn';
  }
  const grant = oncePatternText({ toolName, input });
  if (grant === null || toolName === 'Bash') {
    return 'call';
  }
  const exact = exactGrantOf({ grant });
  if (exact === null) {
    return grant.startsWith('Read(') && !grant.endsWith(FOLDER_READ_END) ? 'call' : 'turn';
  }
  if (exact.field !== WHOLE_INPUT) {
    return toolName === 'Read' ? 'call' : 'turn';
  }
  return limits.isReadOnly && toolClassOf({ toolName }) === 'other' ? 'turn' : 'call';
};

export const onceWordsOf = ({ toolName, input, limits }: Params): OnceWords => {
  const isForTurn = onceReachOf({ toolName, input, limits }) === 'turn';
  const isFolderRead = !limits.isNameOnly && toolClassOf({ toolName }) === 'read';
  const named = isFolderRead ? prefixRuleFor({ toolName, input }).subject : toolName;
  const subject = named.length > SUBJECT_LIMIT ? `${named.slice(0, SUBJECT_LIMIT - 1)}…` : named;
  return {
    isForTurn,
    subject,
    allowLabel: isForTurn ? `Allow ${subject} until this turn ends` : ALLOW_ONCE_LABEL,
  };
};
