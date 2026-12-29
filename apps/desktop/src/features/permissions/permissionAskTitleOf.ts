import { toolClassOf } from '@goodboy/core/permissions';

type Params = {
  readonly asker: string;
  readonly toolName: string;
};

export const permissionAskTitleOf = ({ asker, toolName }: Params): string => {
  const toolClass = toolClassOf({ toolName });
  if (toolClass === 'edit') {
    return `${asker} wants to change a file`;
  }
  return `${asker} wants to run ${toolClass === 'shell' ? 'a command' : toolName}`;
};
