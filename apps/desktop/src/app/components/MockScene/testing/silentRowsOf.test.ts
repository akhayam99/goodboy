import { afterEach, describe, expect, it } from 'vitest';
import { silentRowsOf } from './silentRowsOf';

type DrawParams = {
  readonly html: string;
};

const draw = ({ html }: DrawParams): void => {
  document.body.innerHTML = html;
};

afterEach(() => {
  draw({ html: '' });
});

describe('silentRowsOf', () => {
  it('names a row that asks for no menu on a right click', () => {
    draw({ html: '<li data-row="branch"><span>fix/rounding</span></li>' });
    expect(silentRowsOf({ countOpens: () => 0 })).toEqual(['li data-row: fix/rounding']);
  });

  it('passes a row that asks the menu provider to open', () => {
    let opens = 0;
    draw({ html: '<li data-session-row><span>Round the totals</span></li>' });
    document.querySelector('li')?.addEventListener('contextmenu', () => {
      opens += 1;
    });
    expect(silentRowsOf({ countOpens: () => opens })).toEqual([]);
  });

  it('passes a row that opens a menu of its own', () => {
    draw({ html: '<li data-select-id="a"><span>ledger-core</span></li>' });
    const row = document.querySelector('li');
    row?.addEventListener('contextmenu', () => row.setAttribute('data-menu-open', ''));
    expect(silentRowsOf({ countOpens: () => 0 })).toEqual([]);
  });

  it('leaves out a row with no verb in some state', () => {
    draw({ html: '<div data-week-block><span>Harborline sync</span></div>' });
    expect(silentRowsOf({ countOpens: () => 0 })).toEqual([]);
  });
});
