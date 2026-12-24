// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { stubStoryInvoke } from '../../../../store/storyHarness';
import type { BrowserPasskey } from '../../types';
import { usePasskeys } from './index';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

type Rows = ReadonlyArray<BrowserPasskey>;
type RemoveArgs = { readonly args: { readonly credentialId: string } };
type KeyParams = { readonly credentialId: string; readonly site: string };
type Pending = {
  readonly answer: Promise<Rows>;
  readonly settle: (rows: Rows) => void;
};

const keyOf = ({ credentialId, site }: KeyParams): BrowserPasskey => ({
  credentialId,
  site,
  account: 'dev@acme.test',
  createdMs: 1,
});

const HARBORLINE = keyOf({ credentialId: 'key-harborline', site: 'harborline.dev' });
const NORTHWIND = keyOf({ credentialId: 'key-northwind', site: 'northwind.dev' });
const CASCADIA = keyOf({ credentialId: 'key-cascadia', site: 'cascadia.dev' });

const pending = (): Pending => {
  let settle: (rows: Rows) => void = () => undefined;
  const answer = new Promise<Rows>((resolve) => {
    settle = resolve;
  });
  return { answer, settle };
};

const mount = () => {
  const onFailed = vi.fn();
  const view = renderHook(() => usePasskeys({ onFailed }));
  return { ...view, onFailed };
};

const sitesOf = ({ rows }: { readonly rows: Rows | null }): ReadonlyArray<string> | null =>
  rows === null ? null : rows.map((row) => row.site);

afterEach(() => {
  cleanup();
});

describe('the saved passkeys of the browser', () => {
  it('keeps a removed passkey gone when a list asked during the removal answers late', async () => {
    const listed = pending();
    const removed = pending();
    stubStoryInvoke({
      browser_passkey_list: () => listed.answer,
      browser_passkey_remove: () => removed.answer,
    });
    const { result } = mount();

    let removal: Promise<void> = Promise.resolve();
    act(() => {
      removal = result.current.remove({ credentialId: HARBORLINE.credentialId });
      result.current.read();
    });
    await act(async () => {
      removed.settle([NORTHWIND]);
      await removal;
    });
    await act(async () => {
      listed.settle([HARBORLINE, NORTHWIND]);
      await listed.answer;
    });

    expect(sitesOf({ rows: result.current.rows })).toEqual(['northwind.dev']);
  });

  it('drops a removed passkey from a list that answered while it was being removed', async () => {
    const listed = pending();
    const removed = pending();
    stubStoryInvoke({
      browser_passkey_list: () => listed.answer,
      browser_passkey_remove: () => removed.answer,
    });
    const { result } = mount();

    let removal: Promise<void> = Promise.resolve();
    act(() => {
      removal = result.current.remove({ credentialId: HARBORLINE.credentialId });
      result.current.read();
    });
    await act(async () => {
      listed.settle([HARBORLINE, NORTHWIND]);
      await listed.answer;
    });
    expect(sitesOf({ rows: result.current.rows })).toEqual(['harborline.dev', 'northwind.dev']);
    await act(async () => {
      removed.settle([NORTHWIND]);
      await removal;
    });

    expect(sitesOf({ rows: result.current.rows })).toEqual(['northwind.dev']);
  });

  it('applies both of two removals that overlap, whatever order they answer in', async () => {
    const answers = new Map<string, Pending>([
      [HARBORLINE.credentialId, pending()],
      [NORTHWIND.credentialId, pending()],
    ]);
    stubStoryInvoke({
      browser_passkey_list: () => [HARBORLINE, NORTHWIND, CASCADIA],
      browser_passkey_remove: ({ args }: RemoveArgs) =>
        answers.get(args.credentialId)?.answer ?? [],
    });
    const { result } = mount();
    await act(async () => {
      result.current.read();
      await Promise.resolve();
    });

    let first: Promise<void> = Promise.resolve();
    let second: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.remove({ credentialId: HARBORLINE.credentialId });
      second = result.current.remove({ credentialId: NORTHWIND.credentialId });
    });
    await act(async () => {
      answers.get(NORTHWIND.credentialId)?.settle([HARBORLINE, CASCADIA]);
      await second;
    });
    await act(async () => {
      answers.get(HARBORLINE.credentialId)?.settle([NORTHWIND, CASCADIA]);
      await first;
    });

    expect(sitesOf({ rows: result.current.rows })).toEqual(['cascadia.dev']);
  });

  it('keeps the list and reports the error when a removal fails', async () => {
    stubStoryInvoke({
      browser_passkey_list: () => [HARBORLINE, NORTHWIND],
      browser_passkey_remove: () => Promise.reject(new Error('The keychain said no')),
    });
    const { result, onFailed } = mount();
    await act(async () => {
      result.current.read();
      await Promise.resolve();
    });

    await act(async () => {
      await result.current.remove({ credentialId: HARBORLINE.credentialId });
    });

    expect(sitesOf({ rows: result.current.rows })).toEqual(['harborline.dev', 'northwind.dev']);
    expect(onFailed).toHaveBeenCalledTimes(1);
  });
});
