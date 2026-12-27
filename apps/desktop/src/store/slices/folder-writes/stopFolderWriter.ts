import type { FolderWriter } from './folderWriter';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly writer: FolderWriter;
};

export const stopFolderWriter = async ({ get, writer }: Params): Promise<boolean> => {
  await get().cancelCurrentTurn(writer.sessionId, writer.agentId, 'user');
  return get().agentTurnState[writer.agentId]?.kind !== 'running';
};
