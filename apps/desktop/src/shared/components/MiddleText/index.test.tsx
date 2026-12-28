// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { MiddleText } from '.';

const BRANCH_TAIL = /.{1,14}$/;

const LONG_NAME = 'hl/split-settlement-reconcile-per-market';

afterEach(cleanup);

type Params = { readonly value: string; readonly tail?: RegExp };

const draw = ({ value, tail = BRANCH_TAIL }: Params) => {
  const { container } = render(<MiddleText value={value} tail={tail} />);
  const cut = container.querySelector<HTMLElement>('[data-middle-cut]');
  return {
    container,
    parts: [...(cut?.children ?? [])].map((part) => part.textContent),
    room: cut?.style.flexBasis ?? null,
    whole: container.querySelector('[data-whole]')?.getAttribute('data-whole') ?? null,
  };
};

describe('MiddleText', () => {
  it('leaves a value no longer than its end in one piece', () => {
    const { container, parts } = draw({ value: 'hl/fix-header' });

    expect(container.textContent).toBe('hl/fix-header');
    expect(parts).toEqual([]);
  });

  it('splits a long value into a start and an end that join back into it', () => {
    const { parts } = draw({ value: LONG_NAME });

    expect(parts).toEqual(['hl/split-settlement-reconc', 'ile-per-market']);
    expect(parts.join('')).toBe(LONG_NAME);
  });

  it('asks for room for eight characters of the start beside the end', () => {
    expect(draw({ value: LONG_NAME }).room).toBe('22ch');
  });

  it('asks for no more room than a short start needs', () => {
    expect(draw({ value: 'a.test.tsx', tail: /\.[^./]*$/ }).room).toBe('10ch');
  });

  it('lets the folders of a path go before its file name', () => {
    const { parts, room } = draw({
      value: 'src/ledger/applyWebhookRetryBudget.ts',
      tail: /[^/]*$/,
    });

    expect(parts).toEqual(['src/ledger/', 'applyWebhookRetryBudget.ts']);
    expect(room).toBe('26ch');
  });

  it('keeps the whole value for the cut with no end and for a screen reader', () => {
    const { container, whole } = draw({ value: LONG_NAME });

    expect(whole).toBe(LONG_NAME);
    expect(container.querySelector('.sr-only')?.textContent).toBe(LONG_NAME);
  });
});
