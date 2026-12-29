// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { asCutText, queryTooltipTextOf } from '../../../../../__tests__/helpers/tooltip';
import { BranchName } from '.';

const LONG_NAME = 'hl/split-settlement-reconcile-per-market';

afterEach(cleanup);

type Params = { readonly name: string };

const draw = ({ name }: Params) => {
  const { container } = render(<BranchName name={name} isQuiet={false} />);
  const element = container.querySelector<HTMLElement>('[data-branch-name]');
  const head = container.querySelector<HTMLElement>('[data-middle-head]');
  if (element === null || head === null) {
    throw new Error('the name must be drawn');
  }
  return { element, head };
};

describe('BranchName', () => {
  it('has no tooltip while the whole name shows', () => {
    expect(queryTooltipTextOf({ element: draw({ name: LONG_NAME }).element })).toBeNull();
  });

  it.each([LONG_NAME, 'hl/fix-header'])('says %s whole in a tooltip once it is cut', (name) => {
    const { element, head } = draw({ name });
    asCutText({ element: head });

    expect(queryTooltipTextOf({ element })).toBe(name);
  });

  it('never splits an emoji in two', () => {
    const { element } = draw({ name: 'hl/settle-🚀thirteen-char' });
    const parts = [...element.querySelectorAll('[data-middle-cut] > *')].map(
      (part) => part.textContent,
    );

    expect(parts).toEqual(['hl/settle-', '🚀thirteen-char']);
  });
});
