import { useCallback } from 'react';
import type { SessionId } from '@goodboy/types';
import type { DiffPlace } from '../../components/DiffView/types';
import { openFile } from '../../../open/openFile';

type Params = {
  readonly sessionId: SessionId;
  readonly workingDir: string | null;
};

export const useOpenDiffFileInEditor = ({
  sessionId,
  workingDir,
}: Params): ((place: DiffPlace) => Promise<void>) =>
  useCallback(
    async ({ path, line }: DiffPlace) => {
      if (workingDir === null) {
        return;
      }
      await openFile({ path, line, root: workingDir.replace(/\/$/, ''), sessionId });
    },
    [sessionId, workingDir],
  );
