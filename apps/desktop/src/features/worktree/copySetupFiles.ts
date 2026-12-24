import type { MountId, SessionId } from '@goodboy/types';
import { sessionMountViews } from '../../store/slices/project-mounts/mountRowModel';
import { projectById } from '../../store/slices/projects/projectIndex';
import type { AppStore } from '../../store/store';
import { projectSectionOf } from '../workspace/projectSection';
import { carryPathsOf } from './newWorktreeSettings';
import { setupCopyLineOf } from './setupCopyLineOf';
import type { CarryOutcome } from './carryOutcome';
import { carryIntoWorktree, inspectWorktree } from './worktree';

type Params = {
  readonly getState: () => AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

export type SetupCopy = {
  readonly isCopied: boolean;
  readonly isInPlace: boolean;
  readonly line: string;
};

const IN_PLACE: ReadonlySet<CarryOutcome['status']> = new Set(['copied', 'skipped-exists']);

type LineParams = {
  readonly line: string;
};

const nothingOf = ({ line }: LineParams): SetupCopy => ({
  isCopied: false,
  isInPlace: false,
  line,
});

export const copySetupFiles = async ({
  getState,
  sessionId,
  mountId,
}: Params): Promise<SetupCopy> => {
  const state = getState();
  const view = sessionMountViews({ state, sessionId }).find(
    (candidate) => candidate.id === mountId,
  );
  const project = view === undefined ? null : projectById(state.projects, view.projectId);
  if (view === undefined || project == null) {
    return nothingOf({ line: 'That branch is no longer in the session.' });
  }
  const label = `${project.name}/${view.branch}`;
  const missing = nothingOf({ line: `${label} has no folder on disk to copy into.` });
  if (!view.isAttached || view.worktreePath === null) {
    return missing;
  }
  const { worktreePath } = view;
  const inspection = await inspectWorktree({ repoPath: project.rootPath, worktreePath });
  if (inspection.kind === 'missing') {
    return missing;
  }
  if (inspection.kind === 'registered' && inspection.isMain) {
    return nothingOf({
      line: `${label} is the main checkout, so there is nothing to copy.`,
    });
  }
  const paths = carryPathsOf({
    raw: await state.readProjectValue({ projectId: project.id, key: 'worktree.carry' }),
  });
  if (paths.length === 0) {
    getState().navigate({
      studio: {
        kind: 'workspace',
        tab: 'projects',
        section: projectSectionOf({ projectId: project.id }),
      },
    });
    return nothingOf({
      line: `No setup file is chosen yet for ${project.name}. Tick the ones to copy in Worktree setup.`,
    });
  }
  const outcomes = await carryIntoWorktree({ repoPath: project.rootPath, worktreePath, paths });
  return {
    isCopied: outcomes.some((outcome) => outcome.status === 'copied'),
    isInPlace: outcomes.every((outcome) => IN_PLACE.has(outcome.status)),
    line: setupCopyLineOf({ label, outcomes }),
  };
};
