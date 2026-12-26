import { toolClassOf } from '@goodboy/core/permissions';

type Params = {
  readonly asker: string;
  readonly toolName: string;
};

export const permissionAskTitleOf = ({ asker, toolName }: Params): string => {
  if (toolClassOf({ toolName }) === 'edit') {
    return `${asker} wants to change a file`;
  }
  return `${asker} wants to run ${toolName === 'Bash' ? 'a command' : toolName}`;
};
