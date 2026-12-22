import type { AutoPorts } from '../ports';
import { patchFromBase, type PatchFromBaseReaders } from './patchFromBase';

type Params = {
  readonly readers: PatchFromBaseReaders;
};

export const readOwnPatch =
  ({ readers }: Params): AutoPorts['readOwnPatch'] =>
  ({ sessionId, worktreePath, head }) =>
    patchFromBase({ readers, params: { sessionId, worktreePath, head } });
