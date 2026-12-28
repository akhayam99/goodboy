import type { ReportErrorParams } from '../../notifications/reportError';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import { getProjectValue } from '@goodboy/db';
import type { MountId, Project, SessionId } from '@goodboy/types';
import { readSetupTrust } from '../../../../features/repoTrust/readSetupTrust';
import { setupFailureLineOf } from './setupFailureLineOf';
import { setupHeldLineOf } from './setupHeldLineOf';
import { setupUnfinishedLineOf } from './setupUnfinishedLineOf';
import { tauriDatabase } from '../../../../shared/lib/db';
import {
  carryIntoWorktree,
  worktreeSetupProposal,
  type CreatedWorktree,
} from '../../../../features/worktree/worktree';
import {
  carryPathsOf,
  setupCommandOf,
  setupOfferKey,
  setupOfferValueOf,
  type SetupOffer,
} from '../../../../features/worktree/newWorktreeSettings';

export type RunSetupParams = {
  readonly command: string;
  readonly cwd: string;
};

export type RunSetupResult = {
  readonly exitCode: number;
  readonly output: string;
};

type Params = {
  readonly runSetup?: (params: RunSetupParams) => Promise<RunSetupResult>;
  readonly saveSetting: (key: string, value: string) => Promise<void>;
  readonly reportError: (params: ReportErrorParams) => Promise<void>;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly project: Project;
  readonly created: Pick<CreatedWorktree, 'worktreePath' | 'reused'>;
};

type SaveOfferParams = {
  readonly patch: Partial<SetupOffer>;
};

export const prepareNewWorktree = async ({
  runSetup,
  saveSetting,
  reportError,
  sessionId,
  mountId,
  project,
  created,
}: Params): Promise<string | null> => {
  if (created.reused) {
    return null;
  }
  try {
    const ticked = carryPathsOf({
      raw: await getProjectValue({
        db: tauriDatabase,
        projectId: project.id,
        key: 'worktree.carry',
      }),
    });
    const saved = setupCommandOf({
      raw: await getProjectValue({
        db: tauriDatabase,
        projectId: project.id,
        key: 'worktree.setup',
      }),
    });
    const command =
      saved === undefined
        ? ((await worktreeSetupProposal({ repoPath: project.rootPath }))?.command ?? null)
        : saved;
    if (command === null && ticked.length === 0) {
      return null;
    }
    const trust = await readSetupTrust({ path: created.worktreePath });
    const outcomes =
      ticked.length === 0 || trust === 'outside'
        ? []
        : await carryIntoWorktree({
            repoPath: project.rootPath,
            worktreePath: created.worktreePath,
            paths: ticked,
          });
    const carried = outcomes.filter((outcome) => outcome.status === 'copied').length;
    const skipped = outcomes.length - carried;
    if (command === null && outcomes.length === 0) {
      return null;
    }
    const held =
      runSetup === undefined || command === null || trust === 'trusted' ? null : { command, trust };
    const offer: SetupOffer = {
      command,
      carried,
      skipped,
      state: 'offered',
      ...(held?.trust === 'waits' && { isHeld: true }),
    };
    const saveOffer = async ({ patch }: SaveOfferParams): Promise<void> =>
      saveSetting(setupOfferKey({ mountId }), setupOfferValueOf({ offer: { ...offer, ...patch } }));
    if (held !== null) {
      const fact = setupHeldLineOf(held);
      await saveOffer({ patch: { fact } });
      return fact;
    }
    if (runSetup === undefined || command === null) {
      await saveOffer({ patch: {} });
      return null;
    }
    await saveOffer({ patch: { fact: setupUnfinishedLineOf({ command }) } });
    const setup = await runSetup({ command, cwd: created.worktreePath });
    if (setup.exitCode === 0) {
      await saveOffer({ patch: { state: 'done' } });
      return null;
    }
    const fact = setupFailureLineOf({ command, exitCode: setup.exitCode, output: setup.output });
    await saveOffer({ patch: { fact } });
    return fact;
  } catch (error) {
    await reportError({
      recovery: CHECK_STATE,
      title: "Couldn't prepare the worktree",
      error,
      sessionId,
    });
    return null;
  }
};
