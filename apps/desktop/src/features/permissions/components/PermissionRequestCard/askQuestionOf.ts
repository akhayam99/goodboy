import { toolClassOf } from '@goodboy/core/permissions';

type Params = {
  readonly toolName: string;
};

export const askQuestionOf = ({ toolName }: Params): string => {
  const toolClass = toolClassOf({ toolName });
  if (toolClass === 'shell') {
    return 'Run this command?';
  }
  return toolClass === 'edit' ? 'Change this file?' : `Use ${toolName}?`;
};
