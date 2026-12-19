// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BrowserTabChip } from './BrowserTabChip';

type StateParams = {
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
};

const renderChip = ({ isAsleep, isClosed }: StateParams) =>
  render(
    <BrowserTabChip
      label="Ledger"
      isShown={false}
      url="http://localhost:4010/ledger"
      isPin={false}
      isAsleep={isAsleep}
      isClosed={isClosed}
      onSelect={() => undefined}
    />,
  );

afterEach(cleanup);

describe('tab states in words', () => {
  it('says an asleep tab opens where you left it', async () => {
    renderChip({ isAsleep: true, isClosed: false });

    const chip = screen.getByRole('button', { name: 'Ledger, asleep' });
    await userEvent.setup().hover(chip);
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      'Ledger. Asleep, opens where you left it',
    );
  });

  it('says a closed tab reloads at its address when you open it', async () => {
    renderChip({ isAsleep: true, isClosed: true });

    const chip = screen.getByRole('button', { name: 'Ledger, closed' });
    await userEvent.setup().hover(chip);
    expect((await screen.findByRole('tooltip')).textContent).toBe(
      'Ledger. Closed, reloads at its address when you open it',
    );
  });

  it('says nothing about a tab that is awake', async () => {
    renderChip({ isAsleep: false, isClosed: false });

    const chip = screen.getByRole('button', { name: 'Ledger' });
    await userEvent.setup().hover(chip);
    expect((await screen.findByRole('tooltip')).textContent).toBe('Ledger');
  });
});
