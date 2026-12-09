// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { state, picker } = vi.hoisted(() => ({
  state: {
    sessionArtifacts: { 'session-1': [] } as Record<string, ReadonlyArray<unknown>>,
    artifactLoadErrors: {} as Record<string, string | null>,
    loadSessionArtifacts: vi.fn(async () => undefined),
    openArtifactCreation: vi.fn(),
    reportError: vi.fn(async (_params: Record<string, unknown>) => undefined),
    importWireframe: vi.fn(async (_params: Record<string, unknown>) => ({ id: 'wireframe-9' })),
    sessions: [] as ReadonlyArray<Record<string, unknown>>,
    workspaces: [] as ReadonlyArray<Record<string, unknown>>,
    navigation: {},
    currentWorkspaceId: null,
  },
  picker: { next: null as unknown, isFailing: false },
}));

vi.mock('../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (s: typeof state) => T) => selector(state), {
    getState: () => state,
  }),
}));

vi.mock('../../../wireframes/readWireframeFile', () => ({
  pickWireframeFile: vi.fn(async () => {
    if (picker.isFailing) {
      throw new Error('the file is unreadable');
    }
    return picker.next;
  }),
  readWireframeFile: vi.fn(async () => picker.next),
}));

import { ArtifactList } from './index';
import { revealLabelOf } from '../../../../shared/utils/revealLabelOf';

const SESSION_ID = JSON.parse(JSON.stringify('session-1'));

const FILES_ACTION = 'Import a wireframe or show the folder';

const renderList = (onImported = vi.fn()) => {
  render(
    <ArtifactList
      sessionId={SESSION_ID}
      rows={[]}
      counts={{ all: 0, plan: 0, report: 0, wireframe: 0 }}
      filter="all"
      onFilterChange={vi.fn()}
      onOpen={vi.fn()}
      onImported={onImported}
    />,
  );
  return onImported;
};

describe('ArtifactList states', () => {
  beforeEach(() => {
    state.sessionArtifacts = { 'session-1': [] };
    state.artifactLoadErrors = {};
  });

  it('shows loading rows before an initial read and never the empty state', () => {
    state.sessionArtifacts = {};
    renderList();
    expect(screen.queryByRole('heading', { name: 'Artifacts' })).toBeNull();
    const loading = screen.getByRole('status', { name: 'Loading artifacts' });
    expect(loading.querySelectorAll('li')).toHaveLength(3);
    expect(loading.textContent).toBe('');
    expect(screen.queryByText('No artifacts yet')).toBeNull();
  });

  it('offers Retry and Details after a failed initial read', () => {
    state.sessionArtifacts = {};
    state.artifactLoadErrors = { 'session-1': 'The artifact read failed' };
    renderList();
    screen.getByRole('alert');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.loadSessionArtifacts).toHaveBeenCalledWith('session-1');
    screen.getByRole('button', { name: 'Details' });
    expect(screen.queryByText('No artifacts yet')).toBeNull();
  });
  it('says what will be here, with New artifact in the empty page as the one way to start and no filters', async () => {
    renderList();
    const empty = screen
      .getByRole('heading', { level: 2, name: 'No artifacts yet' })
      .closest('div');

    expect(screen.getByRole('heading', { level: 2, name: 'No artifacts yet' })).toBeDefined();
    expect(screen.getAllByRole('button', { name: 'New artifact' })).toEqual([
      screen.getByTestId('artifact-new'),
    ]);
    expect(empty?.parentElement?.contains(screen.getByTestId('artifact-new'))).toBe(true);
    expect(screen.queryByRole('tablist', { name: 'Artifact kind' })).toBeNull();
    fireEvent.click(screen.getByTestId('artifact-new'));

    expect(await screen.findByRole('menu', { name: 'New artifact' })).toBeDefined();
    expect(screen.getByRole('menuitem', { name: /Report/ })).toBeDefined();
  });

  it('names the filter and clears it when the filter matches nothing', () => {
    const onFilterChange = vi.fn();
    render(
      <ArtifactList
        sessionId={SESSION_ID}
        rows={[]}
        counts={{ all: 3, plan: 0, report: 2, wireframe: 1 }}
        filter="plan"
        onFilterChange={onFilterChange}
        onOpen={vi.fn()}
        onImported={vi.fn()}
      />,
    );

    expect(screen.queryByRole('heading', { name: 'No artifacts yet' })).toBeNull();
    expect(screen.getByText('No plans in this session.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filter' }));

    expect(onFilterChange).toHaveBeenCalledWith('all');
  });
});

describe('ArtifactList header row', () => {
  it('leaves New to the session head once there are artifacts, the folder inside the files action', () => {
    render(
      <ArtifactList
        sessionId={SESSION_ID}
        rows={[]}
        counts={{ all: 2, plan: 1, report: 1, wireframe: 0 }}
        filter="all"
        onFilterChange={vi.fn()}
        onOpen={vi.fn()}
        onImported={vi.fn()}
      />,
    );

    const tabs = screen.getByRole('tablist', { name: 'Artifact kind' });
    expect(tabs.getAttribute('data-size')).toBe('xs');
    expect(screen.queryByTestId('artifact-new')).toBeNull();
    expect(screen.queryByRole('button', { name: revealLabelOf() })).toBeNull();
    const files = screen.getByRole('button', { name: FILES_ACTION });
    expect(files.getAttribute('data-size')).toBe('control');
    fireEvent.click(files);
    expect(screen.getByRole('menuitem', { name: revealLabelOf() })).toBeDefined();
    expect(screen.queryByRole('menuitem', { name: /Report/ })).toBeNull();
  });
});

const renderFilled = ({ onFilterChange = vi.fn() }: { readonly onFilterChange?: () => void }) =>
  render(
    <ArtifactList
      sessionId={SESSION_ID}
      rows={[]}
      counts={{ all: 4, plan: 1, report: 3, wireframe: 0 }}
      filter="all"
      onFilterChange={onFilterChange}
      onOpen={vi.fn()}
      onImported={vi.fn()}
    />,
  );

describe('ArtifactList toolbar', () => {
  it('puts the filters and the files action in one row, with no title row above it', () => {
    const { container } = renderFilled({});

    const toolbars = container.querySelectorAll('[data-slot="list-toolbar"]');
    expect(toolbars).toHaveLength(1);
    const [toolbar] = Array.from(toolbars);
    const tabs = screen.getByRole('tablist', { name: 'Artifact kind' });
    const files = screen.getByRole('button', { name: FILES_ACTION });
    expect(toolbar?.contains(tabs)).toBe(true);
    expect(toolbar?.contains(files)).toBe(true);
    expect(tabs.compareDocumentPosition(files) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(container.querySelector('[data-slot="pane-title-row"]')).toBeNull();
    expect(container.querySelector('[data-slot="pane-toolbar"]')).toBeNull();
  });

  it('shares the left edge of the list: the toolbar and the list sit in the same column', () => {
    const { container } = renderFilled({});

    const toolbar = container.querySelector('[data-slot="list-toolbar"]');
    const column = screen.getByTestId('artifact-lens-drop');
    expect(toolbar?.parentElement).toBe(column);
  });

  it('names the files action for the eye and for the screen reader', () => {
    vi.useFakeTimers();
    try {
      renderFilled({});
      const files = screen.getByRole('button', { name: FILES_ACTION });

      fireEvent.mouseEnter(files);
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(screen.getByRole('tooltip').textContent).toBe(FILES_ACTION);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows no count on a filter with zero items and keeps it selectable', () => {
    const onFilterChange = vi.fn();
    renderFilled({ onFilterChange });

    const wireframes = screen.getByRole('tab', { name: 'Wireframes' });
    expect(wireframes.querySelector('[data-muted-count]')).toBeNull();
    expect(wireframes.hasAttribute('disabled')).toBe(false);
    expect(
      screen.getByRole('tab', { name: /^Reports/ }).querySelector('[data-muted-count]')
        ?.textContent,
    ).toBe('3');
    fireEvent.click(wireframes);
    expect(onFilterChange).toHaveBeenCalledWith('wireframe');
  });
});

const openImport = () => {
  fireEvent.click(screen.getByTestId('artifact-new'));
  fireEvent.click(screen.getByRole('menuitem', { name: /Import wireframe JSON/ }));
};

beforeEach(() => {
  state.importWireframe.mockClear();
  picker.next = null;
  picker.isFailing = false;
  state.reportError.mockClear();
});
afterEach(cleanup);

describe('ArtifactList wireframe import', () => {
  it('says what the validator adjusted and imports on Import anyway', async () => {
    picker.next = {
      status: 'ready',
      fileName: 'cascadia-onboarding.json',
      title: 'Cascadia onboarding',
      sourceText: '{"version":2}',
      fidelity: 'low',
      screenCount: 4,
      device: 'phone',
      version: 2,
      adjustments: ['screens[0].root.width is not part of the wireframe contract'],
    };
    const onImported = renderList();
    openImport();
    await waitFor(() =>
      expect(
        screen.getByText('Cascadia onboarding can be imported with 1 adjustment.'),
      ).toBeDefined(),
    );
    expect(screen.getByTestId('wireframe-import-preview').textContent).toContain(
      '4 screens · phone · version 2',
    );
    fireEvent.click(screen.getByTestId('wireframe-import-confirm'));
    await waitFor(() => expect(onImported).toHaveBeenCalledWith('wireframe-9'));
    expect(state.importWireframe).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Cascadia onboarding', sourceText: '{"version":2}' }),
    );
    expect(screen.queryByTestId('wireframe-import-preview')).toBeNull();
  });

  it('logs a file that cannot be read and draws no red line', async () => {
    picker.isFailing = true;
    renderList();
    openImport();
    await waitFor(() => expect(state.reportError).toHaveBeenCalledOnce());
    expect(state.reportError.mock.calls[0]?.[0]).toMatchObject({
      title: "Couldn't read the wireframe file",
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(state.importWireframe).not.toHaveBeenCalled();
  });

  it('hands Retry the same read and confirms only once it worked', async () => {
    picker.isFailing = true;
    renderList();
    openImport();
    await waitFor(() => expect(state.reportError).toHaveBeenCalledOnce());
    const retry = async (): Promise<boolean> => {
      const run: unknown = state.reportError.mock.calls.at(-1)?.[0]?.retry;
      return typeof run === 'function' ? Boolean(await run()) : false;
    };

    expect(await retry()).toBe(false);
    await waitFor(() => expect(state.reportError).toHaveBeenCalledTimes(2));
    expect(state.reportError.mock.calls[1]?.[0]).toMatchObject({
      title: "Couldn't read the wireframe file",
    });

    picker.isFailing = false;
    picker.next = {
      status: 'ready',
      fileName: 'cascadia-onboarding.json',
      title: 'Cascadia onboarding',
      sourceText: '{"version":2}',
      fidelity: 'low',
      screenCount: 4,
      device: 'phone',
      version: 2,
      adjustments: [],
    };
    expect(await retry()).toBe(true);
    expect(state.reportError).toHaveBeenCalledTimes(2);
    await screen.findByTestId('wireframe-import-preview');
  });

  it('refuses a file it cannot read and imports nothing', async () => {
    picker.next = {
      status: 'invalid',
      fileName: 'notes.json',
      issues: [{ path: 'screens', message: 'expected at least one screen' }],
    };
    renderList();
    openImport();
    await waitFor(() =>
      expect(screen.getByText("notes.json isn't a wireframe file.")).toBeDefined(),
    );
    expect(screen.getByTestId('wireframe-import-issues').textContent).toContain(
      'screens: expected at least one screen',
    );
    expect(state.importWireframe).not.toHaveBeenCalled();
  });
});
