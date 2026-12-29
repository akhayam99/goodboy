// @vitest-environment happy-dom

import type { MailText } from '@goodboy/types';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { spannedTextOf } from '../../../view/testing/spannedTextOf';
import { MailProse } from './index';

const ADDRESS = `https://northwind.example/pay/${'x'.repeat(2_000)}`;
const READ = spannedTextOf({
  pieces: [
    { title: 'Your payment' },
    '\n\n- One\n- Two\n\n',
    { words: 'See the details', address: ADDRESS },
    ' or ',
    { words: 'northwind.example', address: 'https://acme.example/a' },
    '\n\n\u00A9 2026 Northwind',
  ],
});

type DrawParams = {
  readonly read?: MailText;
  readonly isTrusted?: boolean;
  readonly isLinkOff?: boolean;
};

const draw = ({ read = READ, isTrusted = true, isLinkOff = false }: DrawParams = {}) =>
  render(
    <MailProse
      read={read}
      sender={{ domain: 'northwind.example', isTrusted }}
      isAutomatic
      isLinkOff={isLinkOff}
    />,
  );

const opened = vi.fn();
const onOpen = (event: Event) => opened(event instanceof CustomEvent ? event.detail.url : null);

window.addEventListener('goodboy:open-link', onOpen);

afterEach(() => {
  cleanup();
  opened.mockClear();
  vi.unstubAllGlobals();
});

describe('MailProse', () => {
  it('draws titles, lists and links as words', () => {
    const { container } = draw();
    screen.getByRole('heading', { name: 'Your payment' });
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    screen.getByRole('button', { name: 'See the details, northwind.example' });
    expect(container.textContent).not.toContain('xxxx');
    expect(container.textContent).not.toContain('(');
  });

  it('opens a link only after the question, even on the site of the sender', async () => {
    const fetched = vi.fn();
    vi.stubGlobal('fetch', fetched);
    draw();
    const link = screen.getByRole('button', { name: 'See the details, northwind.example' });
    fireEvent.mouseEnter(link);
    fireEvent.click(link);
    await screen.findByRole('dialog', { name: 'Open northwind.example?' });
    screen.getByText('Same site as the sender.');
    expect(screen.getByRole('button', { name: 'Open link' }).dataset['variant']).toBe('primary');
    expect(opened).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open link' }));
    await waitFor(() => expect(opened).toHaveBeenCalledWith(ADDRESS));
    expect(fetched).not.toHaveBeenCalled();
  });

  it('copies the whole address and opens nothing', async () => {
    const writeText = vi.fn(async () => undefined);
    vi.stubGlobal('navigator', { ...window.navigator, clipboard: { writeText } });
    draw();
    fireEvent.click(screen.getByRole('button', { name: 'See the details, northwind.example' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Copy link' }));
    await screen.findByRole('button', { name: 'Copied' });
    expect(writeText).toHaveBeenCalledWith(ADDRESS);
    expect(opened).not.toHaveBeenCalled();
  });

  it('says beside the words that they name another site', async () => {
    draw();
    screen.getByText('goes to acme.example');
    fireEvent.click(screen.getByRole('button', { name: 'northwind.example, acme.example' }));
    await screen.findByText('The words say northwind.example, the link goes to another site.');
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    expect(cancel.dataset['variant']).toBe('primary');
    expect(screen.getByRole('button', { name: 'Open link' }).dataset['variant']).toBe('quiet');
    fireEvent.click(cancel);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(opened).not.toHaveBeenCalled();
  });

  it('opens the link from any of its lines and says the site once', async () => {
    const address = 'https://acme.example/lamp';
    draw({ read: spannedTextOf({ pieces: [{ words: 'Desk lamp\n\nSee the offer', address }] }) });
    expect(screen.getAllByText('acme.example')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'See the offer, acme.example' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Open link' }));
    await waitFor(() => expect(opened).toHaveBeenCalledWith(address));
    screen.getByRole('button', { name: 'Desk lamp, acme.example' });
  });

  it.each([
    ['a rule', '\n---'],
    ['a dash', '\n-'],
    ['a dot', '\n\u2022'],
    ['a second line', '\n\nSee the offer'],
  ])('keeps the warning beside the words that lie when the link ends with %s', (_, end) => {
    const words = `northwind.example${end}`;
    draw({ read: spannedTextOf({ pieces: [{ words, address: 'https://acme.example/a' }] }) });
    const link = screen.getByRole('button', { name: 'northwind.example, acme.example' });
    expect(link.parentElement?.parentElement?.textContent).toContain('goes to acme.example');
  });

  it('keeps the note in the body when the end of the link is in the footer', () => {
    const footer = '\n\n\u00A9 2026 all rights reserved';
    const pieces = [
      'Hello\n\n',
      { words: `northwind.example${footer}`, address: 'https://acme.example/a' },
    ];
    draw({ read: spannedTextOf({ pieces }) });
    expect(
      screen.getAllByText('goes to acme.example').some((note) => note.closest('[inert]') === null),
    ).toBe(true);
    cleanup();
    draw({
      read: spannedTextOf({
        pieces: ['Hello\n\n', { words: `Read it${footer}`, address: 'https://acme.example/a' }],
      }),
    });
    const [note] = screen.getAllByText('acme.example');
    expect(note?.closest('div')?.textContent).toContain('Read it');
  });

  it('shows the host when the sender is not confirmed', () => {
    draw({ isTrusted: false });
    screen.getByText('northwind.example', { selector: 'span' });
  });

  it('keeps every link off in a mail that imitates someone', () => {
    draw({ isLinkOff: true });
    expect(screen.queryAllByRole('button').map((button) => button.textContent)).toEqual(['Footer']);
    screen.getByText('acme.example');
  });

  it('folds the footer and opens it on a press', () => {
    draw();
    const footer = screen.getByRole('button', { name: 'Footer' });
    expect(footer.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(footer);
    expect(footer.getAttribute('aria-expanded')).toBe('true');
    screen.getByText('\u00A9 2026 Northwind');
  });

  it('folds nothing while the mail is cut', () => {
    draw({ read: { ...READ, isTextCut: true } });
    expect(screen.queryByRole('button', { name: 'Footer' })).toBeNull();
  });
});
