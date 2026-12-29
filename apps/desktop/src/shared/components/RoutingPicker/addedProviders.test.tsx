// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { setCustomProviders } from '@goodboy/core/providers';
import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type IsoDateTime,
} from '@goodboy/types';
import { importStore, resetStoryStore, STORE_IMPORT_TIMEOUT_MS } from '../../../store/storyHarness';
import { RoutingPicker } from './index';

type ProviderParams = {
  readonly slug: string;
  readonly name: string;
  readonly ids: ReadonlyArray<string>;
};

const providerOf = ({ slug, name, ids }: ProviderParams): CustomProvider => ({
  id: brandId<CustomProviderId>({ value: slug }),
  name,
  baseUrl: `https://llm.${slug}.dev/v1`,
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
  models: ids.map((id) => ({
    id,
    label: id,
    isEnabled: true,
    inputPerMtok: null,
    outputPerMtok: null,
  })),
});

const FIVE = ['harbor-large', 'harbor-coder', 'relay-9b', 'relay-14b', 'notify-small'];

const onChange = vi.fn();

const openPicker = () => {
  render(
    <RoutingPicker
      connectedProviders={['anthropic', 'custom']}
      provider="custom"
      model="custom-harborline/harbor-large"
      effort={{ editable: true, value: 'medium' }}
      disabled={false}
      ariaLabel="routing"
      onChange={onChange}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /routing/i }));
  return screen.getByRole('group', { name: 'Model' });
};

const namesIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole('button')
    .map((button) => button.getAttribute('aria-label'));

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  setCustomProviders({ providers: [] });
  vi.clearAllMocks();
});

describe('RoutingPicker with an added provider', () => {
  it('shows five rows for five models that are on, and picks the one you press', () => {
    setCustomProviders({
      providers: [providerOf({ slug: 'harborline', name: 'Harborline gateway', ids: FIVE })],
    });

    const list = openPicker();

    expect(namesIn(list)).toEqual(FIVE);
    fireEvent.click(within(list).getByRole('button', { name: 'relay-14b' }));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ provider: 'custom', model: 'custom-harborline/relay-14b' }),
    );
  });

  it('names the provider on each row once there are two, and finds a row by it', () => {
    setCustomProviders({
      providers: [
        providerOf({ slug: 'harborline', name: 'Harborline', ids: FIVE }),
        providerOf({
          slug: 'northwind',
          name: 'Northwind',
          ids: ['harbor-large', 'relay-9b', 'a', 'b'],
        }),
      ],
    });

    const list = openPicker();

    expect(namesIn(list)).toHaveLength(9);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search models' }), {
      target: { value: 'northwind' },
    });
    expect(namesIn(list)).toEqual([
      'harbor-large, Northwind',
      'relay-9b, Northwind',
      'a, Northwind',
      'b, Northwind',
    ]);
  });
});
