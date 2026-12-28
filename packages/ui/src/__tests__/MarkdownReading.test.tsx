// @vitest-environment happy-dom

import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Markdown } from '../components/Markdown';
import { PathList } from '../components/Markdown/PathList';

afterEach(cleanup);

const PATHS = [
  'services/ledger/src/invoices/writers/EntryWriter/index.ts',
  'services/ledger/src/payouts/writers/PayoutRun/index.ts',
  'services/ledger/src/accounts/writers/EntryWriter/index.ts',
  'services/ledger/src/accounts/jobs/closeAccount.ts',
];

type TableParams = {
  readonly cells: ReadonlyArray<string>;
};

const tableOf = ({ cells }: TableParams): string =>
  [
    '| Name | Files | N |',
    '| --- | --- | --- |',
    ...cells.map((cell) => `| Writer | ${cell} | 12 |`),
  ].join('\n');

const quoted = PATHS.map((path) => `\`${path}\``);

const visibleOf = (node: Element): string => {
  const copy = document.createElement('div');
  copy.innerHTML = node.innerHTML;
  copy.querySelectorAll('[data-path-cut]').forEach((cut) => cut.remove());
  return copy.textContent ?? '';
};

const breaksOf = (node: Element | null): ReadonlyArray<string> =>
  [...(node?.querySelectorAll('wbr') ?? [])].map((mark) => {
    const before = document.createRange();
    before.setStart(node ?? mark, 0);
    before.setEndBefore(mark);
    return before.toString().slice(-1);
  });

describe('paths in a table', () => {
  it('keeps the whole path in the text, so a copy is whole', () => {
    const { container } = render(<Markdown text={tableOf({ cells: quoted })} />);

    const paths = [...container.querySelectorAll('td [data-path]')];
    expect(paths.map((path) => path.textContent)).toEqual(PATHS);
  });

  it('shows the shortest tail that no other path of the table shares', () => {
    const { container } = render(<Markdown text={tableOf({ cells: quoted })} />);

    const paths = [...container.querySelectorAll('td [data-path]')];
    expect(paths.map(visibleOf)).toEqual([
      'invoices/writers/EntryWriter/index.ts',
      'PayoutRun/index.ts',
      'accounts/writers/EntryWriter/index.ts',
      'jobs/closeAccount.ts',
    ]);
  });

  it('offers a break only after a slash, never inside a name', () => {
    const { container } = render(<Markdown text={tableOf({ cells: quoted })} />);

    for (const path of container.querySelectorAll('td [data-path]')) {
      const breaks = breaksOf(path);
      expect(breaks.length).toBeGreaterThan(0);
      expect(breaks.every((last) => last === '/')).toBe(true);
    }
  });

  it('folds more than three paths in one cell and opens them in place', () => {
    const { container } = render(<Markdown text={tableOf({ cells: [quoted.join(', ')] })} />);

    const fold = container.querySelector('[data-block="fold"]');
    expect(fold?.getAttribute('data-folded')).toBe('true');
    expect(container.querySelectorAll('[data-block="path-line"]')).toHaveLength(4);
    fireEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(fold?.getAttribute('data-folded')).toBe('false');
    screen.getByRole('button', { name: 'Show fewer' });
  });

  it('leaves prose code whole, with a break after each slash and no cut', () => {
    const { container } = render(<Markdown text={`read ${quoted[0]} first`} />);

    const code = container.querySelector('p code');
    expect(code?.textContent).toBe(PATHS[0]);
    expect(code?.querySelector('[data-path-cut]')).toBeNull();
    expect(breaksOf(code).every((last) => last === '/')).toBe(true);
  });

  it('writes every path and every row in the saved markup', () => {
    const markup = renderToStaticMarkup(
      <Markdown text={tableOf({ cells: [quoted.join(', ')] })} />,
    );
    const holder = document.createElement('div');
    holder.innerHTML = markup;

    expect([...holder.querySelectorAll('[data-path]')].map((path) => path.textContent)).toEqual(
      PATHS,
    );
    expect(holder.querySelector('script, [style]')).toBeNull();
    expect(holder.querySelector('[data-path-cut]')?.innerHTML).toContain(
      'services/<wbr>ledger/<wbr>src/',
    );
  });
});

describe('table columns', () => {
  it('names the column on each cell, so a stacked row still says what a value is', () => {
    const { container } = render(<Markdown text={tableOf({ cells: ['one', 'two'] })} />);

    const row = container.querySelector('tbody tr');
    expect([...(row?.querySelectorAll('td') ?? [])].map((cell) => cell.dataset.label)).toEqual([
      'Name',
      'Files',
      'N',
    ]);
  });

  it('sets a number column narrow and to the right', () => {
    const { container } = render(<Markdown text={tableOf({ cells: ['one', 'two'] })} />);

    const cell = container.querySelector('tbody td:last-child');
    expect(cell?.className).toContain('w-px');
    expect(cell?.className).toContain('text-right');
  });
});

describe('long file lists', () => {
  const listOf = (count: number): string =>
    Array.from({ length: count }, (_, index) => `- \`src/writers/writer${index}.ts\``).join('\n');

  it('folds a list of many files and keeps every one of them in the page', () => {
    const { container } = render(<Markdown text={listOf(12)} />);

    expect(container.querySelectorAll('li')).toHaveLength(12);
    screen.getByRole('button', { name: 'Show 6 more' });
  });

  it('leaves a short list and a list of sentences open', () => {
    render(<Markdown text={listOf(8)} />);
    cleanup();
    render(<Markdown text={Array.from({ length: 12 }, () => '- a plain sentence').join('\n')} />);

    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('PathList', () => {
  it('names the group and keeps each path whole', () => {
    render(<PathList paths={PATHS.slice(0, 2)} label="Files" />);

    const lines = [...screen.getByRole('group', { name: 'Files' }).children];
    expect(lines.map((line) => line.textContent)).toEqual(PATHS.slice(0, 2));
  });
});
