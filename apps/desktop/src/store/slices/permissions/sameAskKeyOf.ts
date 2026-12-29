import { isSecretPath } from '@goodboy/core/auto';
import { askReader } from '../../../shared/platform/askReader';
import { isWindows } from '../../../shared/platform/isWindows';
import { toolFilePath } from '../../../features/chat/utils/toolFilePath';
import type { OpenPermissionAsk } from '../../../features/permissions/openPermissionAsksOf';
import { isCutInput } from './isCutInput';

type Params = Pick<OpenPermissionAsk, 'toolUseId' | 'toolName' | 'input'>;

export const sameAskKeyOf = ({ toolUseId, toolName, input }: Params): string => {
  if (isCutInput({ input })) {
    return toolUseId;
  }
  const own = JSON.stringify([toolName, input]);
  if (askReader().toolClassOf({ toolName }) !== 'read') {
    return own;
  }
  const path = toolFilePath({ input });
  const { pattern } = askReader().prefixRuleFor({ toolName, input });
  return pattern.argsMatcher == null ||
    path === null ||
    isSecretPath({ path, isWindows: isWindows() })
    ? own
    : JSON.stringify(['read', pattern.argsMatcher]);
};
