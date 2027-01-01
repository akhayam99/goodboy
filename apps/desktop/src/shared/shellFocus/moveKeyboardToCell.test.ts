// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { brandId, type SessionId } from '@goodboy/types';
import { moveKeyboardToCell } from './moveKeyboardToCell';

const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });

const draw = (): void => {
  document.body.innerHTML = `
    <input id="outside" />
    <div data-pane-guest="terminal" tabindex="-1"><textarea id="shell"></textarea></div>
    <div data-pane-cell="session-ledger-core" tabindex="-1"></div>
  `;
};

const focusOn = (id: string): void => document.getElementById(id)?.focus();

afterEach(() => {
  document.body.innerHTML = '';
});

describe('the keyboard and the cells of a page', () => {
  it('leaves the shell of a tool on the page for the session', () => {
    draw();
    focusOn('shell');

    moveKeyboardToCell({ sessionId: LEDGER });

    expect(document.activeElement?.getAttribute('data-pane-cell')).toBe('session-ledger-core');
  });

  it('leaves a field outside the cells alone', () => {
    draw();
    focusOn('outside');

    moveKeyboardToCell({ sessionId: LEDGER });

    expect(document.activeElement?.id).toBe('outside');
  });
});
