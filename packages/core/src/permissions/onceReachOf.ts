import { exactGrantOf } from './exactGrantOf';
import { WHOLE_INPUT } from './exactGrantText';
import { oncePatternText, toolClassOf, type ActionTarget } from './permissionActionPatterns';

export type OnceReach = 'call' | 'turn';

type Params = ActionTarget & {
  readonly isReadOnly: boolean;
};

const FOLDER_READ_END = '/**)';

export const onceReachOf = ({ toolName, input, isReadOnly }: Params): OnceReach => {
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
  return isReadOnly && toolClassOf({ toolName }) === 'other' ? 'turn' : 'call';
};
