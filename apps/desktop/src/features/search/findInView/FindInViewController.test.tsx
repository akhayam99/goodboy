// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

vi.mock('../../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { useAppStore } from '../../../store';
import { FindInViewController } from './FindInViewController';

const TRANSCRIPT = `
  <ul data-find-root>
    <li>The settlement export times out</li>
    <li>Page the settlement rows by 500</li>
    <li>Settlement drift closed</li>
  </ul>
`;

const flush = async (): Promise<void> => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(400);
  });
};

const bar = (): HTMLElement => screen.getByRole('search', { name: 'Find in view' });

const field = (): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Find in view' });

const summary = (): string => screen.getByRole('status').textContent ?? '';

const scrolled: Array<string> = [];

beforeEach(() => {
  vi.useFakeTimers();
  scrolled.length = 0;
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
    scrolled.push(this.textContent ?? '');
  };
  useAppStore.setState({ viewFind: null, lastSearchText: '' });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const renderView = (): void => {
  render(
    <>
      <div dangerouslySetInnerHTML={{ __html: TRANSCRIPT }} />
      <FindInViewController />
    </>,
  );
};

describe('find in view', () => {
  it('lands on the match the hit came from and walks the others with Cmd+G', async () => {
    renderView();
    act(() => {
      useAppStore.getState().startViewFind({
        query: 'settlement',
        target: '…Page the settlement rows by 500',
      });
    });
    await flush();
    expect(summary()).toBe('2 of 3');
    expect(field().value).toBe('settlement');
    expect(scrolled.at(-1)).toBe('Page the settlement rows by 500');

    fireEvent.keyDown(window, { code: 'KeyG', metaKey: true });
    await flush();
    expect(summary()).toBe('3 of 3');

    fireEvent.keyDown(window, { code: 'KeyG', metaKey: true, shiftKey: true });
    fireEvent.keyDown(window, { code: 'KeyG', metaKey: true, shiftKey: true });
    await flush();
    expect(summary()).toBe('1 of 3');
  });

  it('does nothing on Cmd+G while no bar is open', async () => {
    renderView();
    act(() => {
      useAppStore.getState().rememberSearchText({ text: 'drift' });
    });
    fireEvent.keyDown(window, { code: 'KeyG', metaKey: true });
    await flush();
    expect(screen.queryByRole('search', { name: 'Find in view' })).toBeNull();
    expect(useAppStore.getState().viewFind).toBeNull();
  });

  it('opens an empty field on the open call, focuses it and finds as the user types', async () => {
    renderView();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    await flush();
    expect(bar()).toBeDefined();
    expect(document.activeElement).toBe(field());
    expect(summary()).toBe('');

    fireEvent.change(field(), { target: { value: 'settlement' } });
    await flush();
    expect(summary()).toBe('1 of 3');

    fireEvent.keyDown(field(), { key: 'Enter' });
    await flush();
    expect(summary()).toBe('2 of 3');

    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });
    await flush();
    expect(summary()).toBe('1 of 3');
  });

  it('says No match at once for typed text the view lacks', async () => {
    renderView();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    fireEvent.change(field(), { target: { value: 'kestrel' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(summary()).toBe('No match');
    expect(screen.getByRole('button', { name: 'Next match' })).toHaveProperty('disabled', true);
  });

  it('puts the cursor back in the field and selects it when the open call comes again', async () => {
    renderView();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    fireEvent.change(field(), { target: { value: 'drift' } });
    await flush();
    field().blur();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    expect(document.activeElement).toBe(field());
    expect(field().selectionStart).toBe(0);
    expect(field().selectionEnd).toBe(5);
  });

  it('starts from the text of the last find when the bar opens again', async () => {
    renderView();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    fireEvent.change(field(), { target: { value: 'drift' } });
    await flush();
    fireEvent.keyDown(field(), { key: 'Escape' });
    await flush();
    act(() => {
      useAppStore.getState().openViewFind();
    });
    await flush();
    expect(field().value).toBe('drift');
    expect(summary()).toBe('1 of 1');
  });

  it('closes on Escape from the field and from the page', async () => {
    renderView();
    act(() => {
      useAppStore.getState().startViewFind({ query: 'kestrel', target: null });
    });
    await flush();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    expect(summary()).toBe('No match');
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    await flush();
    expect(screen.queryByRole('search', { name: 'Find in view' })).toBeNull();
    expect(useAppStore.getState().viewFind).toBeNull();

    act(() => {
      useAppStore.getState().openViewFind();
    });
    fireEvent.keyDown(field(), { key: 'Escape' });
    await flush();
    expect(useAppStore.getState().viewFind).toBeNull();
  });

  it('keeps a panel search off the page while the panel has no find root', async () => {
    renderView();
    act(() => {
      useAppStore.getState().startViewFind({ query: 'settlement', target: null, scope: 'panel' });
    });
    await flush();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3_500);
    });
    expect(summary()).toBe('No match');
    expect(scrolled).toHaveLength(0);
  });
});
