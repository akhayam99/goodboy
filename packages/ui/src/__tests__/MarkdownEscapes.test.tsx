// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Markdown } from '../components/Markdown';
import { parseInline } from '../components/Markdown/parseInline';

afterEach(cleanup);

describe('Markdown backslash escapes and code spans', () => {
  it('drops the backslash before an escapable mark', () => {
    const { container } = render(
      <Markdown text="round per currency \(a value/util\) in ledger-core" />,
    );
    expect(container.textContent).toBe('round per currency (a value/util) in ledger-core');
  });

  it('keeps an escaped star from opening bold', () => {
    const { container } = render(<Markdown text="price \*\*net\*\* stays" />);
    expect(container.querySelector('strong')).toBeNull();
    expect(container.textContent).toBe('price **net** stays');
  });

  it('turns a double backslash into one', () => {
    expect(parseInline({ text: 'a\\\\b' })).toEqual([{ kind: 'text', value: 'a\\b' }]);
  });

  it('keeps a backslash that does not escape a mark', () => {
    expect(parseInline({ text: 'C:\\Harborline\\ledger' })).toEqual([
      { kind: 'text', value: 'C:\\Harborline\\ledger' },
    ]);
  });

  it('trims one space on each side of a code span', () => {
    expect(parseInline({ text: '` roundingByCurrency `' })).toEqual([
      { kind: 'code', value: 'roundingByCurrency' },
    ]);
  });

  it('trims only one space of a wider pad', () => {
    expect(parseInline({ text: '`  net  `' })).toEqual([{ kind: 'code', value: ' net ' }]);
  });

  it('keeps a code span of spaces alone and one padded on a single side', () => {
    expect(parseInline({ text: '`  `' })).toEqual([{ kind: 'code', value: '  ' }]);
    expect(parseInline({ text: '` net`' })).toEqual([{ kind: 'code', value: ' net' }]);
  });

  it('keeps a backslash inside a code span', () => {
    expect(parseInline({ text: '`a\\(b`' })).toEqual([{ kind: 'code', value: 'a\\(b' }]);
  });

  it('shows a tag whose bracket is escaped instead of dropping it', () => {
    const { container } = render(
      <Markdown text={'use \\<Button> or \\<img src="https://acme.test/p.png"> here'} />,
    );
    expect(container.textContent).toBe('use <Button> or <img src="https://acme.test/p.png"> here');
    expect(container.querySelector('img')).toBeNull();
  });

  it('still drops a tag after a backslash that is itself escaped', () => {
    const { container } = render(<Markdown text={'a \\\\<b>c</b>'} />);
    expect(container.textContent).toBe('a \\c');
  });

  it('keeps backslashes inside a fenced block', () => {
    const { container } = render(
      <Markdown text={['```', 'const re = /\\(a\\)/;', '```'].join('\n')} />,
    );
    expect(container.textContent).toContain('const re = /\\(a\\)/;');
  });
});
