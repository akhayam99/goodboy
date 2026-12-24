// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { SessionHeadMeta } from '.';

afterEach(cleanup);

const separatorsOf = (root: HTMLElement): number =>
  [...root.querySelectorAll('[aria-hidden="true"]')].filter((node) => node.textContent === '·')
    .length;

const STATE = <span>Running</span>;

describe('SessionHeadMeta', () => {
  it.each([
    ['claude-opus-5-5', 'Opus 5.5'],
    ['claude-sonnet-9-9', 'Sonnet 9.9'],
    ['acme-ledger-core', 'Acme Ledger Core'],
  ])('names the model %s as %s, never by its raw id', (model, name) => {
    const { container } = render(
      <SessionHeadMeta
        state={STATE}
        model={model}
        provider={null}
        isProviderNamed={false}
        place={null}
      />,
    );

    expect(container.querySelector('[data-head-model]')?.textContent).toBe(name);
  });

  it('reads state, model on provider, then the branch as plain text', () => {
    const { container } = render(
      <SessionHeadMeta
        state={STATE}
        model="claude-opus-5-5"
        provider="anthropic"
        isProviderNamed
        place="cascadia/ledger-rounding"
      />,
    );

    expect(container.textContent).toBe('Running·Opus 5.5 on Claude·cascadia/ledger-rounding');
    expect(separatorsOf(container)).toBe(2);
    expect(container.querySelector('button')).toBeNull();
  });

  it('draws no separator for a missing model or place', () => {
    const { container } = render(
      <SessionHeadMeta state={STATE} model="" provider={null} isProviderNamed place="" />,
    );

    expect(container.textContent).toBe('Running');
  });

  it('leaves the provider out when the page does not name it', () => {
    const { container } = render(
      <SessionHeadMeta
        state={STATE}
        model="claude-opus-5-5"
        provider="anthropic"
        isProviderNamed={false}
        place={null}
      />,
    );

    expect(container.querySelector('[data-head-provider]')).toBeNull();
  });
});
