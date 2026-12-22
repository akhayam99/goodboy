// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MODEL_CATALOGS, defaultHiddenModels } from '@goodboy/core/providers';
import { SETTING_HIDDEN_MODELS } from '../../../../../settings/settings';
import { tooltipTextOf } from '../../../../../../__tests__/helpers/tooltip';
import { ModelsGroup } from './index';

type SaveSetting = (key: string, value: string) => Promise<void>;

type ListedEntry = { readonly providerId: string; readonly ids: ReadonlyArray<string> };

const { state } = vi.hoisted(() => ({
  state: {
    settings: {} as Record<string, string>,
    listedModels: Array.from<ListedEntry>([]),
    saveSetting: vi.fn<SaveSetting>(async () => undefined),
  },
}));

vi.mock('../../../../../../store', () => ({
  useAppStore: <T,>(selector: (store: typeof state) => T) => selector(state),
}));

const savedHidden = (): unknown => {
  const call = state.saveSetting.mock.calls.at(-1);
  return call == null ? null : JSON.parse(call[1]);
};

beforeEach(() => {
  state.settings = {};
  state.listedModels = [];
  state.saveSetting.mockClear();
});

afterEach(cleanup);

describe('ModelsGroup', () => {
  it('shows only the newest version of each line by default and counts what shows', () => {
    render(<ModelsGroup providerId="anthropic" isFocused={false} />);

    const total = MODEL_CATALOGS.anthropic.length;
    const older = defaultHiddenModels().anthropic?.length ?? 0;
    expect(screen.getByText(`${total - older} of ${total} shown`)).toBeDefined();
    const opus = within(screen.getByRole('group', { name: 'Opus versions' }));
    expect(
      opus.getByRole('button', { name: 'Hidden in the picker 4.6' }).getAttribute('aria-pressed'),
    ).toBe('false');
    expect(opus.getByRole('button', { name: '5.6' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('shows every version with Show all and saves the choice for the app', () => {
    render(<ModelsGroup providerId="anthropic" isFocused={false} />);

    fireEvent.click(screen.getByRole('button', { name: 'Show all' }));

    expect(state.saveSetting.mock.calls.at(-1)?.[0]).toBe(SETTING_HIDDEN_MODELS);
    expect(savedHidden()).toMatchObject({ anthropic: [] });
  });

  it('turns a whole family off with its switch', () => {
    state.settings = { [SETTING_HIDDEN_MODELS]: '{}' };
    render(<ModelsGroup providerId="anthropic" isFocused={false} />);

    fireEvent.click(screen.getByRole('switch', { name: 'Haiku' }));

    expect(savedHidden()).toEqual({ anthropic: ['haiku-5.5', 'haiku-4.5'] });
  });

  it('never lets the last visible model go', () => {
    const keys = MODEL_CATALOGS.gemini.map((model) => model.key);
    state.settings = { [SETTING_HIDDEN_MODELS]: JSON.stringify({ gemini: keys.slice(1) }) };
    render(<ModelsGroup providerId="gemini" isFocused={false} />);

    const last = screen.getAllByRole('button', { pressed: true });
    expect(last).toHaveLength(1);
    expect(last[0]?.hasAttribute('disabled')).toBe(true);
    const [only] = last;
    expect(only === undefined ? null : tooltipTextOf({ element: only })).toBe(
      'At least one model stays visible',
    );
  });

  it('says in one line that hidden models are not used unless a task setting names one', () => {
    render(<ModelsGroup providerId="anthropic" isFocused={false} />);

    expect(tooltipTextOf({ element: screen.getByText('Models') })).toBe(
      "Hidden models aren't used by agents, unless a task names one.",
    );
  });

  it('says once, quietly, how many listed models the catalog lacks, and nothing when none', () => {
    const { rerender } = render(<ModelsGroup providerId="cursor" isFocused={false} />);
    expect(screen.queryByText(/this CLI lists/)).toBeNull();

    state.listedModels = [{ providerId: 'cursor', ids: ['harborline-fast', 'northwind-lite'] }];
    rerender(<ModelsGroup providerId="cursor" isFocused={false} />);
    expect(
      screen.getByText('2 models this CLI lists are not in the Goodboy catalog yet'),
    ).toBeDefined();

    state.listedModels = [{ providerId: 'cursor', ids: ['harborline-fast'] }];
    rerender(<ModelsGroup providerId="cursor" isFocused={false} />);
    expect(
      screen.getByText('1 model this CLI lists is not in the Goodboy catalog yet'),
    ).toBeDefined();
  });

  it('shows the line only on the provider whose CLI listed the ids', () => {
    state.listedModels = [{ providerId: 'cursor', ids: ['harborline-fast'] }];
    render(<ModelsGroup providerId="anthropic" isFocused={false} />);
    expect(screen.queryByText(/this CLI lists/)).toBeNull();
  });
});
