// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { REPORT_HINT_LIMIT } from '../../utils/REPORT_HINT_CHIPS';
import { ReportHintPopover } from '.';

type OpenParams = {
  readonly onConfirm?: (params: { readonly hint: string }) => void;
};

const open = async ({ onConfirm = () => undefined }: OpenParams = {}) => {
  const user = userEvent.setup();
  render(
    <ReportHintPopover
      title="Regenerate report"
      confirmLabel="Regenerate"
      trigger={({ arm }) => (
        <button type="button" onClick={arm}>
          Open hint
        </button>
      )}
      onConfirm={onConfirm}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Open hint' }));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Regenerate' })),
  );
  return user;
};

afterEach(cleanup);

describe('ReportHintPopover', () => {
  it('reaches the Hint field with Tab and with Shift+Tab', async () => {
    const user = await open();
    const hint = screen.getByRole('textbox', { name: 'Hint' });
    const confirm = screen.getByRole('button', { name: 'Regenerate' });

    const reached = async ({ isShift }: { readonly isShift: boolean }): Promise<boolean> => {
      for (let step = 0; step < 8; step += 1) {
        await user.tab({ shift: isShift });
        if (document.activeElement === hint) {
          return true;
        }
      }
      return false;
    };

    expect(await reached({ isShift: false })).toBe(true);
    confirm.focus();
    expect(await reached({ isShift: true })).toBe(true);
  });

  it('keeps a chip added to a full hint within the limit', async () => {
    const onConfirm = vi.fn();
    const user = await open({ onConfirm });
    const hint = screen.getByRole('textbox', { name: 'Hint' });
    await user.click(hint);
    await user.paste('a'.repeat(REPORT_HINT_LIMIT));

    await user.click(screen.getByRole('button', { name: 'Shorter' }));
    await user.click(screen.getByRole('button', { name: 'Regenerate' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm.mock.calls[0]?.[0].hint).toHaveLength(REPORT_HINT_LIMIT);
  });
});
