import type { SessionId } from '@goodboy/types';
import { refreshActiveRequest } from '../review-source/refreshActiveRequest';
import { prWriteContext } from './prWriteContext';
import { runPortWrite } from './runPortWrite';
import { noFailureSurface, type PrWriteOptions } from './prWriteOptions';
import type { GetFn } from './types';

const CHANGE_TARGET_FAILURE_TITLE = "Couldn't change the target";

type Params = {
  readonly get: GetFn;
};

type ChangePrTargetParams = Pick<PrWriteOptions, 'mountId' | 'hasFailureSurface'> & {
  readonly sessionId: SessionId;
  readonly prNumber: number;
  readonly target: string;
};

export const changePrTarget = ({ get }: Params) => {
  return async ({
    sessionId,
    prNumber,
    target,
    mountId,
    hasFailureSurface = noFailureSurface,
  }: ChangePrTargetParams): Promise<void> => {
    const scope = mountId === undefined ? {} : { mountId };
    const { session, port } = prWriteContext({
      get,
      sessionId,
      prNumber,
      ...scope,
      failureTitle: () => CHANGE_TARGET_FAILURE_TITLE,
    });
    const readAgain = async (): Promise<void> => {
      await refreshActiveRequest({ get, sessionId, ...scope });
      void get().loadPullRequestView({ sessionId, force: true, ...scope });
    };
    const changed: { from: string | null } = { from: null };
    await runPortWrite({
      get,
      sessionId,
      workspaceId: session.workspaceId,
      title: CHANGE_TARGET_FAILURE_TITLE,
      hasFailureSurface,
      run: async () => {
        const { baseBranch } = await port.read();
        if (baseBranch === target) {
          return;
        }
        await port.changeTarget({ target });
        changed.from = baseBranch;
      },
    });
    await readAgain();
    const { from } = changed;
    if (from === null) {
      return;
    }
    const name = `${port.nouns.short} ${port.nouns.numberPrefix}${prNumber}`;
    get().undoable({
      message: `${name} now goes into ${target}, not ${from}`,
      conflictMessage: `${name} no longer goes into ${target}, so it stays as it is.`,
      undo: async () => {
        const current = await port.read();
        const isOpen = current.state === 'open' || current.state === 'draft';
        if (!isOpen || current.baseBranch !== target) {
          return false;
        }
        await port.changeTarget({ target: from });
        await readAgain();
        return true;
      },
    });
  };
};
