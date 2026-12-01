import type { Workflow } from '@goodboy/types';

type Params = {
  readonly work: string;
  readonly preset: Workflow;
};

export const workflowNotesOf = ({ work, preset }: Params): string => {
  const process = preset.processText?.trim() ?? '';
  return [work, ...(process === '' ? [] : [process])].join('\n\n');
};
