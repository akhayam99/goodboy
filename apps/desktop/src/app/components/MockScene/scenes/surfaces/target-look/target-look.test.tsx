// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { startFooterOf } from '../../../../../../__tests__/helpers/startFooterOf';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { MOCK_SCENES } from '../../../registry';
import { TARGET_LOOK_SCENES } from './target-look';

afterEach(cleanup);

const mount = ({ id }: { readonly id: keyof typeof TARGET_LOOK_SCENES }) => {
  const Scene = TARGET_LOOK_SCENES[id];
  return render(<Scene />);
};

describe('the target look scenes', () => {
  it('registers the scenes for the capture', () => {
    expect(Object.keys(TARGET_LOOK_SCENES)).toEqual([
      'target-look-lead',
      'target-look-agent',
      'target-look-level',
      'target-look-footer',
      'target-look-start',
    ]);
    for (const [id, Scene] of Object.entries(TARGET_LOOK_SCENES)) {
      expect(MOCK_SCENES[id]).toBe(Scene);
    }
  });

  it('draws the Lead page with one chrome row and a model on every reply', () => {
    const { container } = mount({ id: 'target-look-lead' });

    const head = screen.getByRole('banner');
    expect(within(head).queryByRole('button', { name: 'Back' })).toBeNull();
    within(head).getByRole('button', { name: 'Fix the Northwind drawer links' });
    within(head).getByRole('button', { name: /^Switch run/ });
    expect(container.querySelectorAll('[data-shot]')).toHaveLength(1);
    const replies = container.querySelectorAll('p.text-prose');
    const lines = container.querySelectorAll('span[title^="Claude"]');
    expect(replies).toHaveLength(3);
    expect(lines.length).toBeGreaterThanOrEqual(replies.length);
    for (const reply of Array.from(replies)) {
      const line = reply.nextElementSibling;
      expect(line?.getAttribute('title')).toBe('Claude · Opus 5.5 · High · CLI login');
      expect(line?.textContent).toMatch(/^Opus 5\.5·\d+s$/);
    }
  });

  it('names the agent row model and its effort in the hover', () => {
    mount({ id: 'target-look-lead' });

    const row = screen.getByRole('region', { name: 'Implementer' });
    const line = row.querySelector('span[title]');
    expect(line?.getAttribute('title')).toBe('Claude · Haiku 5.5 · Low · CLI login');
    within(row).getByText('Haiku 5.5');
  });

  it('keeps the agent head as links, says the model once and folds the task', async () => {
    const user = userEvent.setup();
    const { container } = mount({ id: 'target-look-agent' });

    const head = screen.getByRole('banner');
    expect(within(head).queryByRole('button', { name: 'Back' })).toBeNull();
    expect(within(head).queryByRole('button', { name: /^Switch run/ })).toBeNull();
    for (const name of ['Fix the Northwind drawer links', 'Release checks', 'Implementer']) {
      within(head).getByRole('button', { name });
    }
    expect(container.textContent?.match(/Haiku 5\.5/g)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /Initiative level/ })).toBeNull();

    const taskBlock = screen.getByText(/The included list inside/).parentElement;
    if (taskBlock === null) {
      throw new Error('task block missing');
    }
    const more = within(taskBlock).getByRole('button', { name: 'More' });
    expect(more.getAttribute('aria-expanded')).toBe('false');
    await user.click(more);
    expect(
      within(taskBlock).getByRole('button', { name: 'Less' }).getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('swaps the level text on hover and returns to the picked one on leave', async () => {
    const user = userEvent.setup();
    mount({ id: 'target-look-level' });

    const dialog = screen.getByRole('dialog', { name: 'Initiative level' });
    within(dialog).getByText('After you approve the plan, it edits, fixes checks and pushes.');
    expect(within(dialog).queryByRole('checkbox')).toBeNull();
    within(dialog).getByText(
      'This goal reaches a pull request. It merges only if the Lead reads that in the goal or the workflow.',
    );

    await user.hover(within(dialog).getByRole('button', { name: /Free to act/ }));
    within(dialog).getByText(/One yes per website, then it clicks, types and saves there/);
    expect(within(dialog).queryByText(/After you approve the plan/)).toBeNull();

    await user.unhover(within(dialog).getByRole('button', { name: /Free to act/ }));
    within(dialog).getByText(/After you approve the plan/);
  });

  it('picks a level, closes the list and shows it on the chip', async () => {
    const user = userEvent.setup();
    mount({ id: 'target-look-level' });

    await user.click(screen.getByRole('button', { name: /Asks only when unclear/ }));

    expect(screen.queryByRole('dialog')).toBeNull();
    const chip = screen.getByRole('button', { name: 'Initiative level 4, Asks only when unclear' });
    expect(chip.getAttribute('aria-expanded')).toBe('false');

    await user.click(chip);
    const dialog = screen.getByRole('dialog', { name: 'Initiative level' });
    expect(
      within(dialog)
        .getByRole('button', { name: /Asks only when unclear/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('draws initiative, limit and model as quiet triggers in one footer, in that order', async () => {
    const user = userEvent.setup();
    const { container } = mount({ id: 'target-look-footer' });

    const triggers = Array.from(
      container.querySelectorAll('[data-composer-footer] [aria-haspopup="dialog"]'),
    );
    expect(triggers.map((trigger) => trigger.getAttribute('aria-label')?.split(/[:,]/)[0])).toEqual(
      ['Initiative level 3', 'Limit', 'Model routing'],
    );
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Limit: $25.00 · default' }));
    screen.getByRole('dialog', { name: 'Limit for this run' });
    await user.click(
      within(screen.getByRole('group', { name: 'Amounts' })).getByRole('button', {
        name: '$10.00',
      }),
    );

    const limit = screen.getByRole('button', { name: 'Limit: $10.00' });
    expect(limit.hasAttribute('data-setting-changed')).toBe(true);
  });

  it('draws the start form as one box, with the model and a disabled Start in its footer', async () => {
    const Scene = TARGET_LOOK_SCENES['target-look-start'];
    const { container } = render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    const footer = await waitFor(() => startFooterOf());
    footer.getByRole('button', { name: /^Model: / });
    const start = footer.getByRole('button', { name: 'Start' });
    expect(start.hasAttribute('disabled')).toBe(true);
    expect(screen.queryByRole('group', { name: 'Run settings' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Change' })).toBeNull();
    expect(container.textContent).not.toContain('Write the goal first.');
  });
});
