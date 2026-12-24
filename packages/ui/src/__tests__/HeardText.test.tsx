// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { HeardText } from '../components/HeardText';

type InParams = {
  readonly container: HTMLElement;
};

const firmIn = ({ container }: InParams): Element | null =>
  container.querySelector('[data-heard-firm]');

const unsureIn = ({ container }: InParams): Element | null =>
  container.querySelector('[data-heard-unsure]');

afterEach(cleanup);

describe('HeardText', () => {
  it('writes the firm words plain and the unsure tail as the real words, fainter', () => {
    const { container } = render(<HeardText firm="apri la" unsure="sessione di" />);

    expect(container.textContent).toBe('apri la sessione di');
    expect(firmIn({ container })?.textContent).toBe('apri la');
    expect(unsureIn({ container })?.textContent).toBe(' sessione di');
    expect(unsureIn({ container })?.className).toContain('text-faint-foreground');
  });

  it('never draws a letter that was not heard', () => {
    const { container, rerender } = render(<HeardText firm="" unsure="open ledger-core" />);
    const seen = new Set<string>();
    for (const [firm, unsure] of [
      ['open', 'ledger-core now'],
      ['open ledger-core', 'now'],
      ['open ledger-core now', ''],
    ] as const) {
      rerender(<HeardText firm={firm} unsure={unsure} />);
      seen.add(container.textContent ?? '');
    }

    expect([...seen]).toEqual(['open ledger-core now']);
  });

  it('keeps a firm word in the same node when more words arrive', () => {
    const { container, rerender } = render(<HeardText firm="open" unsure="ledger-core" />);
    const firm = firmIn({ container });

    rerender(<HeardText firm="open ledger-core" unsure="and push" />);

    expect(firmIn({ container })).toBe(firm);
    expect(firm?.textContent).toBe('open ledger-core');
  });

  it('reads only the firm words aloud and animates nothing', () => {
    const { container } = render(<HeardText firm="open" unsure="ledger-core" />);

    expect(firmIn({ container })?.getAttribute('aria-live')).toBe('polite');
    expect(unsureIn({ container })?.getAttribute('aria-hidden')).toBe('true');
    expect(container.innerHTML).not.toMatch(/animate-|transition/);
  });

  it('draws no unsure node once every word is firm, and no leading space alone', () => {
    const { container, rerender } = render(<HeardText firm="open ledger-core" unsure="" />);

    expect(unsureIn({ container })).toBeNull();

    rerender(<HeardText firm="" unsure="open" />);

    expect(container.textContent).toBe('open');
  });
});
