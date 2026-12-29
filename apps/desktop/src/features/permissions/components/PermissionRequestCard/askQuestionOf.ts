import { askReader } from '../../../../shared/platform/askReader';

type Params = {
  readonly toolName: string;
};

export const askQuestionOf = ({ toolName }: Params): string => {
  const toolClass = askReader().toolClassOf({ toolName });
  if (toolClass === 'shell') {
    return 'Run this command?';
  }
  return toolClass === 'edit' ? 'Change this file?' : `Use ${toolName}?`;
};
