// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useAwayAlertsStore } from '../../../../../notifications/away/awayAlertsStore';
import { CALL_CHIP_DETAILS, CALL_CHIP_HELP } from '../../../../callChipHelp';
import { SETTING_ROWS } from '../../../../settingRows';
import { CallPromptRow } from '.';

beforeEach(() => {
  localStorage.clear();
  useAwayAlertsStore.setState({ isCallChipOn: true });
});

afterEach(cleanup);

describe('the Call prompt row', () => {
  it('shows the prompt on by default and turns it off', async () => {
    render(<CallPromptRow />);

    expect(
      screen
        .getByRole('switch', { name: 'Offer to transcribe when a call starts' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    await userEvent.click(
      screen.getByRole('switch', { name: 'Offer to transcribe when a call starts' }),
    );

    await waitFor(() => expect(useAwayAlertsStore.getState().isCallChipOn).toBe(false));
    expect(localStorage.getItem('goodboy:call-chip:v1')).toBe('0');
  });

  it('shows one line and folds what it reads and keeps behind Details', async () => {
    render(<CallPromptRow />);

    screen.getByText(CALL_CHIP_HELP);
    expect(screen.queryByText(CALL_CHIP_DETAILS)).toBeNull();

    await userEvent.click(screen.getByRole('button', { name: 'What it looks at' }));

    screen.getByText(CALL_CHIP_DETAILS);
    expect(SETTING_ROWS.find((row) => row.key === 'call-chip')?.help).toBe(CALL_CHIP_HELP);
  });

  it('keeps the legal words and claims no permission fact', () => {
    expect(CALL_CHIP_DETAILS).toContain('On by default');
    expect(CALL_CHIP_DETAILS).toContain('On a Mac that can transcribe, it also opens when');
    expect(CALL_CHIP_DETAILS).toContain("each app's id and two on or off flags");
    expect(CALL_CHIP_DETAILS).toContain('only the call apps and browsers it knows are kept');
    expect(CALL_CHIP_DETAILS).toContain('the rest is dropped');
    expect(CALL_CHIP_DETAILS).toContain('Nothing is captured until you press Start transcribing');
    expect(CALL_CHIP_DETAILS).toContain("Off, calls aren't noticed");
    expect(CALL_CHIP_DETAILS).not.toMatch(/permission/i);
  });
});
