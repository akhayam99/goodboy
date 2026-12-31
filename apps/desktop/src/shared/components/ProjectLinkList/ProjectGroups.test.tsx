// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { IsoDateTime, Project, ProjectId, WorkspaceId } from '@goodboy/types';

const { describeProject } = vi.hoisted(() => ({ describeProject: vi.fn(async () => undefined) }));

vi.mock('../../../store', () => ({
  useAppStore: <T,>(selector: (s: Record<string, unknown>) => T) =>
    selector({
      settings: {},
      folderPresence: {},
      reportError: vi.fn(async () => undefined),
      setProjectStarred: vi.fn(async () => undefined),
      updateProjectBaseBranch: vi.fn(async () => undefined),
      describeProject,
    }),
  useWorkspaceHasUnread: () => false,
}));
vi.mock('../../../features/workspace/hooks/useProjectGitStatuses', () => ({
  useProjectGitStatuses: () => [],
}));

import { tooltipTextOf } from '../../../__tests__/helpers/tooltip';
import { ProjectGroups } from './ProjectGroups';

const NOW = '2026-08-22T00:00:00.000Z' as IsoDateTime;
const WORKSPACE_ID = 'ws-1' as WorkspaceId;

const overrides = {
  defaultProviderId: null,
  defaultBranchPrefix: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
} as const;

const project = ({
  id,
  name,
  starred = false,
  description = null,
}: {
  readonly id: string;
  readonly name: string;
  readonly starred?: boolean;
  readonly description?: string | null;
}): Project => ({
  id: id as ProjectId,
  workspaceId: WORKSPACE_ID,
  name,
  rootPath: `/repos/${id}`,
  kind: 'folder',
  description,
  overrides,
  createdAt: NOW,
  updatedAt: NOW,
  ...(starred ? { starredAt: NOW } : {}),
});

const LONG_DESCRIPTION =
  'Merchant notices and payout delay emails, with the full templates, the send windows and the retry rules for every region';

afterEach(() => {
  cleanup();
  describeProject.mockClear();
});

describe('ProjectGroups', () => {
  it('freezes grouping while the pointer is inside, then regroups once it leaves', () => {
    const a = project({ id: 'p-a', name: 'admin-console' });
    const b = project({ id: 'p-b', name: 'billing-worker' });
    const onUnlink = vi.fn(async () => undefined);

    const { rerender } = render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[a, b]}
        busy={false}
        query=""
        onUnlink={onUnlink}
      />,
    );

    expect(screen.queryByText('Starred')).toBeNull();

    fireEvent.mouseEnter(screen.getByTestId('project-groups'));
    rerender(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[{ ...a, starredAt: NOW }, b]}
        busy={false}
        query=""
        onUnlink={onUnlink}
      />,
    );

    expect(screen.queryByText('Starred')).toBeNull();

    fireEvent.mouseLeave(screen.getByTestId('project-groups'));
    expect(screen.getByText('Starred')).toBeDefined();
  });

  it('calls the unstarred group Other projects once a Starred group is shown', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[
          project({ id: 'p-a', name: 'admin-console', starred: true }),
          project({ id: 'p-b', name: 'billing-worker' }),
        ]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    expect(screen.getByText('Starred')).toBeDefined();
    expect(screen.getByText('Other projects')).toBeDefined();
    expect(screen.queryByText('All projects')).toBeNull();
  });

  it('draws no group label when nothing is starred, the one group needs none', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[project({ id: 'p-a', name: 'admin-console' })]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    expect(screen.queryAllByRole('heading')).toHaveLength(0);
    expect(screen.queryByText('Other projects')).toBeNull();
  });

  it('draws Starred and Other projects as two headed groups with their counts', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[
          project({ id: 'p-a', name: 'payments-api', starred: true }),
          project({ id: 'p-b', name: 'ledger-core', starred: true }),
          project({ id: 'p-c', name: 'notify-relay' }),
        ]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    const starred = screen.getByRole('region', { name: 'Starred' });
    const others = screen.getByRole('region', { name: 'Other projects' });
    expect(within(starred).getByRole('heading', { name: 'Starred' })).toBeDefined();
    expect(within(starred).getByText('2')).toBeDefined();
    expect(
      tooltipTextOf({ element: within(starred).getByRole('heading', { name: 'Starred' }) }),
    ).toBe('Agents and pickers list these first.');
    expect(within(others).getByRole('heading', { name: 'Other projects' })).toBeDefined();
    expect(within(others).getByText('1')).toBeDefined();
    expect(
      within(starred)
        .getAllByRole('button', { name: /^Edit / })
        .map((button) => button.textContent),
    ).toEqual(['ledger-core', 'payments-api']);
  });

  it('reserves the star at rest for starred rows and reveals it on the others', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[
          project({ id: 'p-a', name: 'payments-api', starred: true }),
          project({ id: 'p-c', name: 'notify-relay' }),
        ]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    const starred = screen.getByRole('button', { name: 'Starred: payments-api' });
    const other = screen.getByRole('button', { name: 'Starred: notify-relay' });
    expect(starred.getAttribute('aria-pressed')).toBe('true');
    expect(other.getAttribute('aria-pressed')).toBe('false');
  });

  it('puts the scripts slot in the open editor card, never on the row', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[project({ id: 'p-a', name: 'payments-api' })]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
        editorScripts={({ project: entry }) => <p>Scripts slot of {entry.name}</p>}
      />,
    );

    expect(screen.queryByRole('button', { name: /^Scripts/ })).toBeNull();
    expect(screen.queryByText('Scripts slot of payments-api')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Edit payments-api' }));

    expect(screen.getByText('Scripts slot of payments-api')).toBeDefined();
  });

  it('shows the first 8 of All and reveals the rest on Show more', () => {
    const projects = Array.from({ length: 9 }, (_, index) =>
      project({ id: `p-${index}`, name: `project-${index}` }),
    );

    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={projects}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    expect(screen.getAllByRole('img', { name: 'Folder' })).toHaveLength(8);
    fireEvent.click(screen.getByRole('button', { name: 'Show 1 more' }));
    expect(screen.getAllByRole('img', { name: 'Folder' })).toHaveLength(9);
  });

  it('shows every match while searching, without the Show more pagination', () => {
    const projects = Array.from({ length: 9 }, (_, index) =>
      project({ id: `p-${index}`, name: `project-${index}` }),
    );

    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={projects}
        busy={false}
        query="project"
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    expect(screen.getAllByRole('img', { name: 'Folder' })).toHaveLength(9);
    expect(screen.queryByRole('button', { name: /show \d+ more/i })).toBeNull();
  });

  it('says No description quietly and never hides it until hover', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[project({ id: 'p-a', name: 'notify-relay' })]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    screen.getByText('No description');
    expect(screen.queryByText('Add a description')).toBeNull();
  });

  it('prints a long description whole', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[
          project({ id: 'p-a', name: 'acme-merchant-notices', description: LONG_DESCRIPTION }),
        ]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );

    expect(screen.getByText(LONG_DESCRIPTION).hasAttribute('data-truncated-text')).toBe(true);
  });

  it('edits in a field that holds the whole text, restores on Escape and saves on Enter', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[
          project({ id: 'p-a', name: 'acme-merchant-notices', description: LONG_DESCRIPTION }),
        ]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit acme-merchant-notices' }));

    const field = screen.getByRole('textbox', { name: 'Description of acme-merchant-notices' });
    expect(field.tagName).toBe('TEXTAREA');
    expect(field).toHaveProperty('value', LONG_DESCRIPTION);
    fireEvent.change(field, { target: { value: 'Sends notices' } });
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(field).toHaveProperty('value', LONG_DESCRIPTION);
    fireEvent.change(field, { target: { value: 'Sends notices' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    expect(describeProject).toHaveBeenCalledWith({
      projectId: 'p-a',
      description: 'Sends notices',
    });
  });

  it('keeps the placeholder of an empty description field', () => {
    render(
      <ProjectGroups
        workspaceId={WORKSPACE_ID}
        projects={[project({ id: 'p-a', name: 'notify-relay' })]}
        busy={false}
        query=""
        onUnlink={vi.fn(async () => undefined)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Edit notify-relay' }));

    screen.getByPlaceholderText('Add a one-line description');
  });
});
