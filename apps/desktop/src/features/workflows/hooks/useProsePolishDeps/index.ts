import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { resolutionAsTask } from '../../../providers/resolutionAsTask';
import { useResolution } from '../../../providers/hooks/useResolution';
import type { ProsePolishDeps } from '../../polishInOrder';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly workingDir: string | null;
};

export const useProsePolishDeps = ({ workspaceId, workingDir }: Params): ProsePolishDeps => {
  const resolution = useResolution({ task: 'prose_polish', workspaceId });
  const taskModel = useMemo(() => resolutionAsTask({ resolution }), [resolution]);
  return { ...taskModel, workspaceId, ...(workingDir !== null && { workingDir }) };
};
