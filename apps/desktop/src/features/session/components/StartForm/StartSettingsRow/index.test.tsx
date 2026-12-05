import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { StartSettingItem, StartSettingWords } from '../startSettingsOf';
import { StartSettingsRow } from '.';

type ItemParams = {
  readonly key: StartSettingItem['key'];
  readonly words: StartSettingWords | null;
};

const itemOf = ({ key, words }: ItemParams): StartSettingItem => ({
  key,
  node: <span>{`${key} chip`}</span>,
  isChanged: false,
  words,
});

const ITEMS: ReadonlyArray<StartSettingItem> = [
  itemOf({ key: 'where', words: { lead: '', value: 'harbor-portal' } }),
  itemOf({ key: 'level', words: { lead: 'Initiative', value: '3, works on its own' } }),
  itemOf({ key: 'limit', words: { lead: 'Limit', value: '$8.00' } }),
  itemOf({ key: 'guidance', words: null }),
];

const line = (): string => document.querySelector('[data-start-settings-line]')?.textContent ?? '';

describe('StartSettingsRow', () => {
  afterEach(cleanup);

  it('reads the settings as one sentence, the level first and the projects last', () => {
    render(<StartSettingsRow items={ITEMS} />);

    expect(line()).toBe('Initiative 3, works on its own · Limit $8.00 · harbor-portal');
    expect(screen.queryByText('level chip')).toBeNull();
  });

  it('opens every control under Change and closes them on Done', () => {
    render(<StartSettingsRow items={ITEMS} />);

    fireEvent.click(screen.getByRole('button', { name: 'Change' }));

    for (const key of ['where', 'level', 'limit', 'guidance']) {
      screen.getByText(`${key} chip`);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('limit chip')).toBeNull();
  });

  it('leads with who works, keeps only the shown settings and ends on the model', () => {
    render(
      <StartSettingsRow
        items={ITEMS}
        lead={[{ lead: '', value: 'Lead plans it' }]}
        tail={[{ lead: '', value: 'Sonnet 5.5' }]}
        shown={['level', 'limit', 'where']}
      />,
    );

    expect(line()).toBe(
      'Lead plans it · Initiative 3, works on its own · Limit $8.00 · harbor-portal · Sonnet 5.5',
    );
  });

  it('names the limit on the shown line only when it was changed', () => {
    const changedLimit = ITEMS.map((item) =>
      item.key === 'limit' ? { ...item, isChanged: true } : item,
    );
    const { rerender } = render(<StartSettingsRow items={ITEMS} shown={['level', 'where']} />);

    expect(line()).not.toContain('Limit');

    rerender(<StartSettingsRow items={changedLimit} shown={['level', 'where']} />);

    expect(line()).toBe('Initiative 3, works on its own · Limit $8.00 · harbor-portal');
  });

  it('opens the plan above the controls and the model line below them', () => {
    render(
      <StartSettingsRow
        items={ITEMS}
        before={<span>plan row</span>}
        after={<span>model line</span>}
      />,
    );

    expect(screen.queryByText('plan row')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Change' }));

    const panel = screen.getByText('plan row').parentElement;
    const order = Array.from(panel?.children ?? []).map((child) => child.textContent ?? '');
    expect(order[0]).toBe('plan row');
    expect(order[order.length - 2]).toBe('model line');
  });

  it('draws nothing when no setting applies', () => {
    render(<StartSettingsRow items={[]} />);

    expect(screen.queryByRole('group', { name: 'Run settings' })).toBeNull();
  });
});
