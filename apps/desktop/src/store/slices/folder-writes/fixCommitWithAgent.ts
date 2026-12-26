import type { GetFn } from '../../slice-types';
import { selectKindRouting } from '../agents/selectKindRouting';
import { selectMountById } from '../project-mounts/selectors';
import { commitFixBrief } from './commitFixBrief';
import type { FixCommitParams } from './types';

type Params = FixCommitParams & {
  readonly get: GetFn;
};

const COMMIT_FIXER_NAME = 'Commit fixer';
const FOLDER_GONE = 'The folder of this branch is no longer here.';

export const fixCommitWithAgent = async ({
  get,
  sessionId,
  mountId,
  output,
}: Params): Promise<void> => {
  const state = get();
  const mount = selectMountById({ state, sessionId, mountId });
  if (mount === null) {
    throw new Error(FOLDER_GONE);
  }
  await state.spawnAgent(sessionId, {
    name: COMMIT_FIXER_NAME,
    kindOverride: 'implementer',
    ...selectKindRouting({ state, sessionId, kind: 'implementer' }),
    initialPrompt: commitFixBrief({ branch: mount.branch, output }),
    mountId,
    focus: 'none',
  });
};
