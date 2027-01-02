import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { READER_DRAWER_STORAGE_KEY, RIGHT_DRAWER_STORAGE_KEY } from '@goodboy/ui';
import { PageCellShell } from '../../../../app/components/MockScene/scenes/PageCellShell';
import { StudioFrame } from '../../../../app/components/StudioFrame';
import { InboxStudioLayout } from './InboxStudioLayout';

type ObserverCallback = (entries: ReadonlyArray<{ contentRect: { width: number } }>) => void;

const stubColumnWidth = (width: number) => {
  class StubObserver {
    private readonly callback: ObserverCallback;
    constructor(callback: ObserverCallback) {
      this.callback = callback;
    }
    observe() {
      this.callback([{ contentRect: { width } }]);
    }
    disconnect() {}
  }
  vi.stubGlobal('ResizeObserver', StubObserver);
};

const shell = ({ drawer }: { readonly drawer: string | null }) => (
  <PageCellShell kind="inbox" leftRail={<nav aria-label="Places" />}>
    <InboxStudioLayout main={<p>rows</p>} drawer={drawer === null ? null : <p>{drawer}</p>} />
  </PageCellShell>
);

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('InboxStudioLayout', () => {
  it('has no filter rail: the list owns the page', () => {
    stubColumnWidth(1600);
    render(shell({ drawer: null }));

    expect(screen.queryByRole('complementary', { name: 'Task filters' })).toBeNull();
    expect(screen.getByText('rows')).toBeDefined();
  });

  it('opens the item in the detail panel beside the page container, never inside it', () => {
    stubColumnWidth(1600);
    const { container } = render(shell({ drawer: 'record' }));
    const page = container.querySelector<HTMLElement>('[data-container="page"]');
    const panel = screen.getByRole('complementary', { name: 'Task' });

    expect(panel.getAttribute('data-drawer-mode')).toBe('push');
    expect(panel.textContent).toContain('record');
    expect(page?.contains(panel)).toBe(false);
  });

  it('saves the task pane width under its own key, never under a shared tier key', () => {
    stubColumnWidth(1600);
    render(shell({ drawer: 'record' }));

    fireEvent.keyDown(screen.getByRole('separator', { name: 'Resize the task pane' }), {
      key: 'ArrowLeft',
    });

    expect(localStorage.getItem('goodboy:detail-width:studio-inbox:v1')).not.toBeNull();
    expect(localStorage.getItem(READER_DRAWER_STORAGE_KEY)).toBeNull();
    expect(localStorage.getItem(RIGHT_DRAWER_STORAGE_KEY)).toBeNull();
  });

  it('starts the task pane at the reader default, not at the old reader key, and keeps its own once resized', () => {
    localStorage.setItem(READER_DRAWER_STORAGE_KEY, '600');
    stubColumnWidth(1600);
    const view = render(shell({ drawer: 'record' }));
    const separator = () => screen.getByRole('separator', { name: 'Resize the task pane' });

    expect(separator().getAttribute('aria-valuenow')).toBe('720');
    fireEvent.keyDown(separator(), { key: 'ArrowLeft' });
    const saved = localStorage.getItem('goodboy:detail-width:studio-inbox:v1');
    view.unmount();
    localStorage.setItem(READER_DRAWER_STORAGE_KEY, '900');
    render(shell({ drawer: 'record' }));

    expect(separator().getAttribute('aria-valuenow')).toBe(saved);
  });

  it.each([
    ['alone, where the shell draws the panel', false],
    ['in a cell, which draws its own panel', true],
  ] as const)('reaches the fields of the open task from the page %s', (_place, isBoxed) => {
    stubColumnWidth(1600);
    const drawerRef = createRef<HTMLDivElement>();
    const layout = (
      <InboxStudioLayout
        main={<p>rows</p>}
        drawer={<textarea aria-label="Reply" />}
        drawerRef={drawerRef}
      />
    );
    render(
      isBoxed ? (
        <StudioFrame kind="inbox" placement="cell" isBoxed onClose={() => undefined}>
          {layout}
        </StudioFrame>
      ) : (
        <PageCellShell kind="inbox" leftRail={<nav aria-label="Places" />}>
          {layout}
        </PageCellShell>
      ),
    );

    expect(drawerRef.current?.querySelector('textarea')).toBe(
      screen.getByRole('textbox', { name: 'Reply' }),
    );
  });

  it('closes the pane when the item is deselected', () => {
    stubColumnWidth(1600);
    const view = render(shell({ drawer: 'record' }));

    view.rerender(shell({ drawer: null }));

    expect(screen.queryByRole('complementary', { name: 'Task' })).toBeNull();
    expect(screen.queryByText('record')).toBeNull();
  });

  it('keeps its own drawer column when no studio frame hosts it', () => {
    stubColumnWidth(1600);
    render(<InboxStudioLayout main={<p>rows</p>} drawer={<p>record</p>} />);

    expect(screen.getByRole('complementary', { name: 'Task' })).toBeDefined();
    expect(screen.getByText('record')).toBeDefined();
  });
});
