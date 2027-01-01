import { expect, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { DEFAULT_WORKFLOW_RULES, type FolderGitProbe, type WorkspaceId } from '@goodboy/types';
import { seedPolicyScene } from '../../../app/components/MockScene/scenes/providerPolicySeed';
import { openWorkspacePage } from '../../../features/workspace/openWorkspacePage';
import {
  type Ctx,
  type Row,
  WAIT,
  click,
  clickButton,
  openPalette,
  useAppStore,
  workspacePage,
} from './harness';

const RULE_LABEL = 'Provider priority';

const currentWorkspaceId = (): WorkspaceId => {
  const id = useAppStore.getState().currentWorkspaceId;
  if (id === null) {
    throw new Error('the board seed has no current workspace');
  }
  return id;
};

const openModelsPolicy = async (): Promise<void> => {
  const workspaceId = currentWorkspaceId();
  seedPolicyScene({ workspaceId });
  const seeded = useAppStore.getState().workspaceOverrides[workspaceId];
  if (seeded === undefined) {
    throw new Error('the board seed has no overrides for its workspace');
  }
  useAppStore.setState({
    workspaceOverrides: {
      ...useAppStore.getState().workspaceOverrides,
      [workspaceId]: {
        ...seeded,
        workflowRules: DEFAULT_WORKFLOW_RULES,
      },
    },
  });
  await openPalette(/^Workspace settings: Models/, 'Models');
  await workspacePage();
  await screen.findByRole('region', { name: 'Order' });
};

const everyRunLeavesThePolicyToModels = async (): Promise<void> => {
  await screen.findByRole('region', { name: 'How much agents ask' });
  expect(screen.queryByRole('region', { name: 'Run models' })).toBeNull();
  expect(useAppStore.getState().appStudio?.kind).toBe('workspace');
  expect(screen.queryByRole('button', { name: 'Open Models' })).toBeNull();
  expect(screen.queryByRole('tablist', { name: RULE_LABEL })).toBeNull();
};

const workInTheFolder = ({ sessionId }: Ctx): string => {
  const state = useAppStore.getState();
  const session = state.sessions.find((candidate) => candidate.id === sessionId);
  const project = state.projects.find(
    (candidate) => candidate.workspaceId === session?.workspaceId && candidate.kind === 'repo',
  );
  if (project === undefined) {
    throw new Error('the board seed has no repository project');
  }
  const probe: FolderGitProbe = {
    path: project.rootPath,
    state: 'none',
    rootPath: null,
    branch: null,
    commitCount: 0,
    remoteUrl: null,
    hasRemoteBranch: false,
  };
  useAppStore.setState({
    projects: [{ ...project, kind: 'folder', remoteUrl: undefined }],
    sessionProjectMounts: { ...state.sessionProjectMounts, [sessionId]: [] },
    sessionMounts: { ...state.sessionMounts, [sessionId]: [] },
    folderPurpose: { [project.id]: 'code' },
    folderGit: { [project.id]: probe },
    probeFolderGit: async () => probe,
    githubStatus: { available: false, mode: 'absent', scopes: [], scoped: false },
  });
  return project.name;
};

export const POLICY_ROWS: ReadonlyArray<Row> = [
  {
    name: 'policy: the provider order lives in Models and Every run holds no second policy control',
    covers: ['openWorkspacePage', 'studio:workspace', 'palette:Runs'],
    door: 'palette',
    open: async () => {
      await openModelsPolicy();
      openWorkspacePage({ section: 'general' });
    },
    lands: everyRunLeavesThePolicyToModels,
  },
  {
    name: 'publish a folder: gh missing, press Install, then the signed-in form',
    covers: ['folder:publish', 'folder:gh-missing'],
    open: async (ctx) => {
      const name = workInTheFolder(ctx);
      let hasTool = false;
      const refresh = vi.fn(async () => {
        if (!hasTool) {
          return;
        }
        useAppStore.setState({
          githubStatus: {
            available: true,
            mode: 'gh-cli',
            user: 'dana-reyes',
            scopes: [],
            scoped: false,
          },
        });
      });
      useAppStore.setState({ refreshGithubConnection: refresh });

      await clickButton(`More for ${name}`);
      await click(await screen.findByRole('menuitem', { name: 'Publish' }, WAIT));
      const panel = await screen.findByRole('region', { name: /^Publish / });
      expect(
        within(panel)
          .getByRole('tab', { name: 'Use an existing repository' })
          .getAttribute('aria-selected'),
      ).toBe('true');
      await click(within(panel).getByRole('tab', { name: 'Create on GitHub' }));
      expect(within(panel).queryByRole('button', { name: /^Publish/ })).toBeNull();
      await within(panel).findByText('brew install gh', undefined, WAIT);
      hasTool = true;
      await click(within(panel).getByRole('button', { name: 'Install' }));
    },
    lands: async () => {
      const panel = await screen.findByRole('region', { name: /^Publish / });
      expect(
        await within(panel).findByText('Connected as dana-reyes', undefined, WAIT),
      ).toBeDefined();
      expect(within(panel).getByLabelText('Repository name')).toBeDefined();
      expect(within(panel).queryByText('Install the GitHub CLI')).toBeNull();
      expect(within(panel).queryByRole('button', { name: /^Publish/ })).toBeNull();
      expect(within(panel).getByRole('button', { name: 'Cancel' })).toBeDefined();
    },
  },
];
