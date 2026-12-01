// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Markdown } from '../components/Markdown';
import { parseInline } from '../components/Markdown/parseInline';

afterEach(cleanup);

const PULL = 'https://github.com/acme/ledger-core/pull/42';

describe('autolink', () => {
  it('links an address inside a sentence', () => {
    expect(parseInline({ text: `Opened ${PULL} on ledger-core` })).toEqual([
      { kind: 'text', value: 'Opened ' },
      { kind: 'link', url: PULL, children: [{ kind: 'text', value: PULL }] },
      { kind: 'text', value: ' on ledger-core' },
    ]);
  });

  it('keeps a closing period out of the address', () => {
    expect(parseInline({ text: `Done, see ${PULL}.` })).toEqual([
      { kind: 'text', value: 'Done, see ' },
      { kind: 'link', url: PULL, children: [{ kind: 'text', value: PULL }] },
      { kind: 'text', value: '.' },
    ]);
  });

  it('keeps a closing parenthesis and a comma out of the address', () => {
    expect(parseInline({ text: `(see ${PULL}), then` })).toEqual([
      { kind: 'text', value: '(see ' },
      { kind: 'link', url: PULL, children: [{ kind: 'text', value: PULL }] },
      { kind: 'text', value: '), then' },
    ]);
  });

  it('keeps an underscore inside the address', () => {
    const url = 'https://ci.harborline.dev/runs/run_42_final';
    expect(parseInline({ text: `Run ${url}` })).toEqual([
      { kind: 'text', value: 'Run ' },
      { kind: 'link', url, children: [{ kind: 'text', value: url }] },
    ]);
  });

  it('does not link inside a word or inside code', () => {
    expect(parseInline({ text: 'xhttps://acme.dev' })).toEqual([
      { kind: 'text', value: 'xhttps://acme.dev' },
    ]);
    expect(parseInline({ text: '`https://acme.dev`' })).toEqual([
      { kind: 'code', value: 'https://acme.dev' },
    ]);
  });

  it('does not nest a link inside a labelled link', () => {
    expect(parseInline({ text: `[${PULL}](${PULL})` })).toEqual([
      { kind: 'link', url: PULL, children: [{ kind: 'text', value: PULL }] },
    ]);
  });

  it('links an address that stands alone on a line', () => {
    const { container } = render(<Markdown text={PULL} />);
    const link = container.querySelector('a');
    expect(link?.getAttribute('href')).toBe(PULL);
    expect(link?.textContent).toBe(PULL);
  });

  it('links an address inside a sentence in the rendered page', () => {
    const { container } = render(<Markdown text={`Opened ${PULL}. Checks run.`} />);
    expect(container.querySelector('a')?.getAttribute('href')).toBe(PULL);
    expect(container.textContent).toBe(`Opened ${PULL}. Checks run.`);
  });
});
