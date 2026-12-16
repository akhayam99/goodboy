// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import type { AttachmentState } from '@goodboy/core/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FIXTURE_SESSION, aView } from '../../testing/autoViewFixtures';
import { AutoDockAttachments } from '.';

afterEach(cleanup);

type ShownParams = {
  readonly attachments: ReadonlyArray<readonly [string, AttachmentState]>;
};

const shown = ({ attachments }: ShownParams) =>
  render(
    <AutoDockAttachments
      sessionId={FIXTURE_SESSION}
      view={{
        ...aView(),
        attachments: attachments.map(([fileName, state]) => ({
          id: `id-${fileName}`,
          fileName,
          state,
        })),
      }}
    />,
  );

describe('the images of a Lead chat in the dock', () => {
  it('says nothing when the chat has no image', () => {
    const { container } = shown({ attachments: [] });

    expect(container.textContent).toBe('');
  });

  it('keeps a quiet way to reopen an image once every image is done', () => {
    const { container } = shown({ attachments: [['acme-receipt.png', 'resolved']] });

    expect(container.textContent).not.toContain('in play');
    fireEvent.click(screen.getByRole('button', { name: 'Show images' }));
    const list = screen.getByRole('list', { name: 'Images of this chat' });
    expect(list.textContent).toContain('acme-receipt.png');
    expect(screen.getByRole('button', { name: 'Reopen image' })).toBeDefined();
  });

  it('counts the images still in play and shows each one with its state when opened', () => {
    shown({
      attachments: [
        ['harborline-nav.png', 'planned'],
        ['checkout-error.png', 'open'],
        ['ledger-diff.png', 'resolved'],
      ],
    });

    fireEvent.click(screen.getByRole('button', { name: '2 of 3 images still in play' }));
    const list = screen.getByRole('list', { name: 'Images of this chat' });
    expect(list.textContent).toContain('harborline-nav.pngplanned');
    expect(list.textContent).toContain('checkout-error.pngopen');
    expect(list.textContent).toContain('ledger-diff.pngresolved');
    expect(screen.getAllByRole('button', { name: 'Mark image done' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Reopen image' })).toHaveLength(1);
  });

  it('shows the newest few and lets the older ones be shown', () => {
    shown({
      attachments: Array.from({ length: 9 }, (_, index) => [`northwind-${index}.png`, 'open']),
    });

    fireEvent.click(screen.getByRole('button', { name: '9 of 9 images still in play' }));
    const list = screen.getByRole('list', { name: 'Images of this chat' });
    expect(list.textContent).toContain('northwind-8.png');
    expect(list.textContent).not.toContain('northwind-2.png');

    fireEvent.click(screen.getByRole('button', { name: 'Show 3 older images' }));
    expect(list.textContent).toContain('northwind-2.png');
    expect(screen.getAllByRole('button', { name: 'Mark image done' })).toHaveLength(9);
  });
});
