import { useCallback, useEffect } from 'react';
import { brandId, type FolderGitProbe, type Project, type ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { sceneClock } from '../../sceneClock';
import { SETTINGS_WORKSPACE, SETTINGS_WORKSPACE_ID } from '../audit/settingsSeed';
import { mockSceneIpc } from '../mockSceneIpc';
import { WorkspaceSectionScene } from '../surfaces/workspace-page/WorkspaceSectionScene';
import { FIRST_COMMIT_PATH, FIRST_COMMIT_PLAN } from './firstCommitSeed';
import { publishPlanOf } from './publishPlanOf';
import { useSceneSteps } from './useSceneSteps';

export type GitLaterState =
  | 'none'
  | 'review'
  | 'tracked'
  | 'local'
  | 'empty'
  | 'missing'
  | 'publish'
  | 'publish-secret'
  | 'publish-looks'
  | 'publish-key'
  | 'publish-key-waits'
  | 'publish-failed';

type Props = {
  readonly theme: 'dark' | 'light';
  readonly state: GitLaterState;
};

const clock = sceneClock({ anchor: '2026-10-17T14:02:00.000Z' });
const NOW = clock.iso({ at: '2026-10-17T14:02:00.000Z' });

const WEB_ID = brandId<ProjectId>({ value: 'mock-nogit-project-acme-web' });

const WEB: Project = {
  id: WEB_ID,
  workspaceId: SETTINGS_WORKSPACE_ID,
  name: 'acme-web',
  rootPath: FIRST_COMMIT_PATH,
  kind: 'folder',
  baseBranch: null,
  description: 'Marketing site',
  goodboyIgnore: 'this-mac',
  goodboyIgnoreCheckedAt: NOW,
  overrides: SETTINGS_WORKSPACE.overrides,
  createdAt: NOW,
  updatedAt: NOW,
};

type ProbeParams = {
  readonly state: FolderGitProbe['state'];
  readonly commitCount: number;
};

const probeOf = ({ state, commitCount }: ProbeParams): FolderGitProbe => ({
  path: FIRST_COMMIT_PATH,
  state,
  rootPath: state === 'none' ? null : FIRST_COMMIT_PATH,
  branch: state === 'none' ? null : 'main',
  commitCount,
  remoteUrl: null,
  hasRemoteBranch: false,
});

type SceneSeed = {
  readonly kind: Project['kind'];
  readonly probe: FolderGitProbe;
  readonly presence: 'present' | 'missing';
};

const NO_GIT = probeOf({ state: 'none', commitCount: 0 });

const WITH_COMMITS: SceneSeed = {
  kind: 'folder',
  probe: probeOf({ state: 'tracked', commitCount: 12 }),
  presence: 'present',
};

const SEEDS: Readonly<Record<GitLaterState, SceneSeed>> = {
  none: { kind: 'folder', probe: NO_GIT, presence: 'present' },
  review: { kind: 'folder', probe: NO_GIT, presence: 'present' },
  tracked: {
    kind: 'folder',
    probe: probeOf({ state: 'tracked', commitCount: 1 }),
    presence: 'present',
  },
  local: {
    kind: 'repo',
    probe: probeOf({ state: 'tracked', commitCount: 3 }),
    presence: 'present',
  },
  empty: {
    kind: 'folder',
    probe: probeOf({ state: 'empty', commitCount: 0 }),
    presence: 'present',
  },
  missing: { kind: 'folder', probe: NO_GIT, presence: 'missing' },
  publish: { kind: 'folder', probe: NO_GIT, presence: 'present' },
  'publish-secret': WITH_COMMITS,
  'publish-looks': WITH_COMMITS,
  'publish-key': WITH_COMMITS,
  'publish-key-waits': WITH_COMMITS,
  'publish-failed': { kind: 'folder', probe: NO_GIT, presence: 'present' },
};

const NO_STEPS: ReadonlyArray<string> = [];
const OPEN_PUBLISH: ReadonlyArray<string> = ['Publish'];
const PICK_PRIVATE: ReadonlyArray<string> = ['Publish', 'Private'];
const PRESS_PUBLISH: ReadonlyArray<string> = [...PICK_PRIVATE, 'Publish'];

const STEPS: Readonly<Record<GitLaterState, ReadonlyArray<string>>> = {
  none: NO_STEPS,
  review: NO_STEPS,
  tracked: NO_STEPS,
  local: NO_STEPS,
  empty: NO_STEPS,
  missing: NO_STEPS,
  publish: OPEN_PUBLISH,
  'publish-secret': OPEN_PUBLISH,
  'publish-looks': PICK_PRIVATE,
  'publish-key': PICK_PRIVATE,
  'publish-key-waits': PICK_PRIVATE,
  'publish-failed': PRESS_PUBLISH,
};

export const GitLaterScene = ({ theme, state }: Props) => {
  useSceneSteps({ isReady: true, labels: STEPS[state] });
  const seed = useCallback(() => {
    applyDocumentTheme({ theme });
    const plan = publishPlanOf({ state });
    if (plan !== null) {
      mockSceneIpc((command) => (command === 'folder_git_publish_plan' ? plan : undefined));
    }
    const { kind, probe, presence } = SEEDS[state];
    useAppStore.setState({
      projects: [{ ...WEB, kind, baseBranch: kind === 'repo' ? 'main' : null }],
      folderPurpose: { [WEB_ID]: 'code' },
      folderGit: { [WEB_ID]: probe },
      folderGitNotice: {},
      folderPresence: { [WEB_ID]: presence },
      checkFolderPresence: async () => presence,
      githubStatus: {
        available: true,
        mode: 'gh-cli',
        user: 'dana-reyes',
        scopes: [],
        scoped: false,
      },
      folderGitChoice: {},
      firstCommitPlans: { [WEB_ID]: FIRST_COMMIT_PLAN },
      probeFolderGit: async () => probe,
      loadFirstCommitPlan: async () => FIRST_COMMIT_PLAN,
      loadProjectGitStatus: async () => undefined,
      loadProjectRootScripts: async () => undefined,
      loadScriptPins: async () => undefined,
      checkGoodboyIgnore: async () => undefined,
      publishProject: async () => ({
        kind: 'failed',
        step: 'push',
        message: 'Could not resolve host: github.com',
        remoteUrl: 'https://github.com/dana-reyes/acme-web',
      }),
      loadTerminalWorkspaceFolder: async () => undefined,
    });
  }, [theme, state]);

  useEffect(() => {
    applyDocumentTheme({ theme });
  }, [theme]);

  return (
    <WorkspaceSectionScene
      section={state === 'review' ? 'track-with-git' : 'folder-options'}
      seed={seed}
    />
  );
};
