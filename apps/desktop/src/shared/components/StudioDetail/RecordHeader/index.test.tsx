import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { GitMerge, Send, Unlink, CircleX } from '@goodboy/ui/icons';
import type { RecordFrame, RecordVerb, RecordVerbs } from '../RecordActions/types';
import { PageHeadSlotContext } from '@goodboy/ui';
import { ObjectMenuProvider } from '../../../../features/actions/components/ObjectMenuProvider';
import { RecordHeader } from './index';

afterEach(cleanup);

const verb = (overrides: Partial<RecordVerb> & Pick<RecordVerb, 'key' | 'label'>): RecordVerb => ({
  icon: Send,
  onRun: vi.fn(),
  isBusy: false,
  blockedReason: null,
  confirm: null,
  ...overrides,
});

const VERBS: RecordVerbs = {
  secondary: [
    verb({
      key: 'merge',
      label: 'Merge',
      icon: GitMerge,
      confirm: {
        title: 'Merge !87?',
        description: 'It cannot be undone.',
        confirmLabel: 'Confirm merge',
      },
    }),
  ],
  overflow: [verb({ key: 'draft', label: 'Convert to draft' })],
  destructive: [
    verb({
      key: 'close',
      label: 'Close merge request',
      icon: CircleX,
      confirm: {
        title: 'Close !87?',
        description: 'You can reopen it.',
        confirmLabel: 'Confirm close',
      },
    }),
  ],
};

const frame = (overrides: Partial<RecordFrame> = {}): RecordFrame => ({
  primary: <button type="button">Start from HBL-412</button>,
  sessionVerbs: [verb({ key: 'unlink', label: 'Unlink', icon: Unlink })],
  onRefresh: vi.fn(),
  onClose: vi.fn(),
  ...overrides,
});

const EXTERNAL = {
  url: 'https://gitlab.com/harborline/ledger-core/-/merge_requests/87',
  label: 'MR',
};

describe('RecordHeader', () => {
  it('reads identity, title, then one primary before the secondaries', () => {
    render(
      <RecordHeader
        provider="gitlab"
        identifier="!87"
        title="Batch settlement writes in ledger-core"
        state={<span>Open</span>}
        externalRef={EXTERNAL}
        verbs={VERBS}
        frame={frame()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: 'Batch settlement writes in ledger-core' }),
    ).toBeDefined();
    expect(screen.getByText('!87')).toBeDefined();
    expect(screen.getByText('Open')).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Open on GitLab' })).toBeNull();
    const identity = screen.getByText('!87').parentElement as HTMLElement;
    expect(within(identity).getByRole('button', { name: 'Start from HBL-412' })).toBeDefined();
    expect(within(identity).queryByRole('button', { name: 'Merge' })).toBeNull();
    const actions = screen
      .getByRole('button', { name: 'Merge' })
      .closest('[data-slot="record-actions"]');
    expect(actions).not.toBeNull();
  });

  it('sets the star and Open full on the identity line when the pane offers them', () => {
    const onOpenFull = vi.fn();
    const onToggle = vi.fn();
    render(
      <RecordHeader
        provider="linear"
        identifier="HBL-412"
        title="Ledger export times out over 10k rows"
        frame={{ ...frame(), onOpenFull, star: { isStarred: true, onToggle } }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Open full page' }));
    expect(onOpenFull).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Star HBL-412' }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(
      screen.getByRole('heading', { name: 'Ledger export times out over 10k rows' }).className,
    ).toContain('text-title');
  });

  it('opens the record menu on a right click on the title, in the list and on the full page', async () => {
    const slot = document.createElement('div');
    document.body.append(slot);
    for (const place of [null, slot]) {
      render(
        <ObjectMenuProvider>
          <PageHeadSlotContext.Provider value={place}>
            <RecordHeader
              provider="linear"
              identifier="HBL-412"
              title="Ledger export times out over 10k rows"
              externalRef={EXTERNAL}
              frame={frame()}
            />
          </PageHeadSlotContext.Provider>
        </ObjectMenuProvider>,
      );

      fireEvent.contextMenu(screen.getByText('Ledger export times out over 10k rows'));
      expect((await screen.findAllByRole('menuitem')).length).toBeGreaterThan(0);
      cleanup();
    }
    slot.remove();
  });

  it('keeps the whole title in the heading with no cut and no tooltip copy', () => {
    const title = 'Ledger export times out over 10k rows when the March ledger holds split refunds';
    render(<RecordHeader provider="linear" identifier="HBL-412" title={title} frame={frame()} />);

    const heading = screen.getByRole('heading', { level: 1, name: title });
    expect(heading.querySelector('[data-record-title]')?.textContent).toBe(title);
    expect(heading.querySelector('[data-truncated-text]')).toBeNull();
  });

  it('orders the overflow from the registry: what changes it, the copies, then what closes it', () => {
    render(
      <RecordHeader
        provider="gitlab"
        identifier="!87"
        title="Batch settlement writes"
        externalRef={EXTERNAL}
        verbs={VERBS}
        frame={frame()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for !87' }));

    expect(
      screen.getAllByRole('menuitem').map((item) => item.getAttribute('data-menu-label')),
    ).toEqual([
      'Convert to draft',
      'Unlink',
      'Open on GitLab',
      'Copy link',
      'Copy !87',
      'Close merge request',
    ]);
  });

  it('asks before a destructive verb from the menu and runs it only on confirm', async () => {
    const onRun = vi.fn(async () => undefined);
    render(
      <RecordHeader
        provider="gitlab"
        identifier="!87"
        title="Batch settlement writes"
        verbs={{ ...VERBS, destructive: [{ ...(VERBS.destructive[0] as RecordVerb), onRun }] }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More actions for !87' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Close merge request' }));
    expect(onRun).not.toHaveBeenCalled();
    expect(screen.getByRole('group', { name: 'Close !87?' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm close' }));

    await waitFor(() => expect(onRun).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Close !87?' })).toBeNull());
  });

  it('keeps a blocked secondary visible and inert', () => {
    const onRun = vi.fn();
    render(
      <RecordHeader
        provider="bitbucket"
        identifier="#44"
        title="Retry settled batches"
        verbs={{
          secondary: [
            verb({ key: 'approve', label: 'Approve', onRun, blockedReason: 'Not yours' }),
          ],
          overflow: [],
          destructive: [],
        }}
      />,
    );

    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(approve);
    expect(onRun).not.toHaveBeenCalled();
  });

  it('closes from the identity line only when a frame asks for it', () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <RecordHeader
        provider="linear"
        identifier="CAS-231"
        title="Refunds"
        frame={frame({ onClose })}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledOnce();
    unmount();

    render(<RecordHeader provider="linear" identifier="CAS-231" title="Refunds" />);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });
});
