import type { Session, Workspace } from '@goodboy/types';
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { githubOf } from '../../../../../test/storyHarness/northwindFixture';
import type { SessionGithubState } from '../../../../../store/types';
import type { WorldBuilder } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

const GOALS = ['Close the Harborline ledger export', 'Ship the payout receipts'];

type Params = {
  readonly workspace: Workspace;
};

const doneSessionsOf = ({ workspace }: Params): ReadonlyArray<Session> =>
  GOALS.map((goal) =>
    aSession({
      workspaceId: workspace.id,
      goal,
      createdAt: workDayAt({ day: 1 }),
      updatedAt: workDayAt({ day: 1 }),
    }),
  );

type MergedParams = {
  readonly session: Session;
};

const mergedOf = ({ session }: MergedParams): SessionGithubState => {
  const github = githubOf({ title: session.goal, headBranch: 'nw/done' });
  return github.pr === null
    ? github
    : {
        ...github,
        pr: { ...github.pr, state: 'merged', mergeable: null, updatedAt: workDayAt({ day: 1 }) },
      };
};

export const workWorkspaces: WorldBuilder = ({ fx, commandId }) => {
  if (commandId !== 'workspace.open' && commandId !== 'doneLane.archiveOlder') {
    return null;
  }
  const acme = aWorkspace({ name: 'Acme', slug: 'acme' });
  const cascadia = aWorkspace({ name: 'Cascadia', slug: 'cascadia' });
  const done = [acme, cascadia].flatMap((workspace) => doneSessionsOf({ workspace }));
  return workCaseWorld({
    state: {
      workspaces: [fx.workspace, acme, cascadia],
      sessions: [...(fx.state.sessions ?? []), ...done],
      sessionGithub: {
        ...fx.state.sessionGithub,
        ...Object.fromEntries(done.map((session) => [session.id, mergedOf({ session })])),
      },
    },
  });
};
