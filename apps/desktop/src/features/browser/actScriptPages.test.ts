// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  runActScript,
  type ActScriptAnswer,
  type ActScriptParams,
} from '../../__tests__/helpers/runActScript';

type PressParams = Pick<ActScriptParams, 'op' | 'isAsked'> & {
  readonly name: string;
};

type IdParams = {
  readonly id: string;
};

type HitParams = {
  readonly hit: Element;
};

type BoxParams = {
  readonly box: Element;
  readonly overflow: string;
  readonly room: number;
};

const pressed: Array<string> = [];
const overflowOf = new Map<Element, string>();
const roomOf = new Map<Element, number>();
const tops = new Map<Element, number>();

const byId = ({ id }: IdParams): HTMLElement => {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`no ${id}`);
  }
  return found;
};

const showOnTop = ({ hit }: HitParams): void => {
  let owner = Object.getPrototypeOf(document);
  while (!Object.hasOwn(owner, 'elementFromPoint')) {
    owner = Object.getPrototypeOf(owner);
  }
  vi.spyOn(owner, 'elementFromPoint').mockReturnValue(hit);
};

const press = async ({ op, name, isAsked }: PressParams): Promise<ActScriptAnswer> => {
  const { controls = [] } = await runActScript({ op: 'controls' });
  const ref = String(controls.find((control) => control.name === name)?.ref ?? '');
  const { bound = '' } = await runActScript({ op: 'facts', ref });
  return runActScript({ op, ref, expect: bound, ...(isAsked === true ? { isAsked } : {}) });
};

const scrollable = ({ box, overflow, room }: BoxParams): void => {
  overflowOf.set(box, overflow);
  roomOf.set(box, room);
};

const topOf = ({ id }: IdParams): number => tops.get(byId({ id })) ?? 0;

beforeEach(() => {
  pressed.length = 0;
  overflowOf.clear();
  roomOf.clear();
  tops.clear();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  showOnTop({ hit: document.body });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
  const styleOf = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      new Proxy(styleOf(element), {
        get: (style, key) => {
          if (key === 'opacity') {
            return '1';
          }
          return key === 'overflowY'
            ? (overflowOf.get(element) ?? 'visible')
            : Reflect.get(style, key);
        },
      }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a control that changed itself before the click', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="send" role="button" tabindex="0">Send</div>';
    const send = byId({ id: 'send' });
    send.addEventListener('mousedown', () => send.setAttribute('aria-pressed', 'true'));
    send.addEventListener('click', () => pressed.push('send'));
  });

  it('is never told as pressed after a yes', async () => {
    const answer = await press({ op: 'click', name: 'Send', isAsked: true });

    expect(answer.error).toBe('changed');
    expect(pressed).toEqual([]);
  });

  it('is done by its events when nobody was asked', async () => {
    expect(await press({ op: 'click', name: 'Send' })).toMatchObject({ ok: true, isChanged: true });
    expect(pressed).toEqual([]);
  });

  it.each([
    ['name', () => byId({ id: 'send' }).setAttribute('aria-label', 'Send to all')],
    ['visible text', () => byId({ id: 'send' }).replaceChildren('Send to all')],
  ])('answers changed when its %s is another one now', async (_, change) => {
    byId({ id: 'send' }).addEventListener('mousedown', change);

    expect((await press({ op: 'click', name: 'Send' })).error).toBe('changed');
    expect(pressed).toEqual([]);
  });
});

describe('a control that says whether it opens a popup', () => {
  it.each([
    ['menuitem', 'false', false],
    ['button', 'false', false],
    ['menuitem', ' FALSE ', false],
    ['menuitem', '', false],
    ['button', '', false],
    ['menuitem', 'menu', true],
    ['button', 'true', true],
    ['button', 'dialog', true],
  ])('reads a %s with aria-haspopup "%s" as %s', async (role, value, hasPopup) => {
    document.body.innerHTML = `<div role="${role}" tabindex="0" aria-haspopup="${value}">More</div>`;
    const { controls = [] } = await runActScript({ op: 'controls' });
    const ref = String(controls[0]?.ref);

    expect((await runActScript({ op: 'facts', ref })).control).toMatchObject({ role, hasPopup });
  });

  it('keeps a closed opener an opener', async () => {
    document.body.innerHTML =
      '<div role="button" tabindex="0" aria-haspopup="false" aria-expanded="false">More</div>';
    const { controls = [] } = await runActScript({ op: 'controls' });
    const ref = String(controls[0]?.ref);

    expect((await runActScript({ op: 'facts', ref })).control).toMatchObject({ hasPopup: true });
  });
});

describe('a link to a route of the same page', () => {
  it('is never told as followed when only its own state changed', async () => {
    document.body.innerHTML = '<a id="reports" href="#/reports">Reports</a>';
    const link = byId({ id: 'reports' });
    link.addEventListener('mousedown', () => link.setAttribute('aria-selected', 'true'));

    expect((await press({ op: 'click', name: 'Reports' })).error).toBe('changed');
  });
});

describe('what the script keeps in the page', () => {
  it('works on a page that holds an element with an id of ours', async () => {
    document.body.innerHTML = '<a id="__goodboyAct" href="/orders">Orders</a>';
    vi.stubGlobal('__goodboyAct', byId({ id: '__goodboyAct' }));

    const { controls = [] } = await runActScript({ op: 'controls' });

    expect(controls.map((control) => control.name)).toEqual(['Orders']);
    vi.unstubAllGlobals();
  });

  it('keeps its refs under the key it was given', async () => {
    document.body.innerHTML = '<button id="save">Save</button>';
    const { controls = [] } = await runActScript({ op: 'controls', store: 'store-2' });
    const ref = String(controls[0]?.ref);

    expect((await runActScript({ op: 'facts', ref, store: 'store-2' })).control).not.toBeNull();
    expect((await runActScript({ op: 'facts', ref, store: 'store-3' })).control).toBeNull();
  });
});

describe('scrolling with no control named', () => {
  beforeEach(() => {
    document.body.innerHTML =
      '<div id="outer"><div id="inner"><p id="row">Northwind</p></div></div>';
    showOnTop({ hit: byId({ id: 'row' }) });
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(100);
    vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function (this: Element) {
      return tops.get(this) ?? 0;
    });
    vi.spyOn(Element.prototype, 'scrollBy').mockImplementation(function (
      this: Element,
      ...[step]: ReadonlyArray<unknown>
    ) {
      const next = (tops.get(this) ?? 0) + Number(Reflect.get(Object(step), 'top'));
      tops.set(this, Math.min(roomOf.get(this) ?? 0, Math.max(0, next)));
    });
    vi.spyOn(window, 'scrollBy').mockImplementation(() => {
      pressed.push('window');
    });
  });

  it('moves the box under the centre of the page and says so', async () => {
    scrollable({ box: byId({ id: 'inner' }), overflow: 'auto', room: 500 });
    scrollable({ box: byId({ id: 'outer' }), overflow: 'scroll', room: 500 });

    expect(await runActScript({ op: 'scroll' })).toMatchObject({ ok: true, isChanged: true });
    expect(topOf({ id: 'inner' })).toBe(80);
    await runActScript({ op: 'scroll', to: 'up' });
    expect(topOf({ id: 'inner' })).toBe(0);
    expect(topOf({ id: 'outer' })).toBe(0);
    expect(pressed).toEqual([]);
  });

  it('moves the next box around when the inner one is at its end', async () => {
    scrollable({ box: byId({ id: 'inner' }), overflow: 'auto', room: 0 });
    scrollable({ box: byId({ id: 'outer' }), overflow: 'auto', room: 500 });

    await runActScript({ op: 'scroll' });

    expect(topOf({ id: 'outer' })).toBe(80);
    expect(pressed).toEqual([]);
  });

  it('moves the window when no box around scrolls', async () => {
    scrollable({ box: byId({ id: 'inner' }), overflow: 'hidden', room: 500 });

    await runActScript({ op: 'scroll' });

    expect(topOf({ id: 'inner' })).toBe(0);
    expect(pressed).toEqual(['window']);
  });
});

describe('the list of controls', () => {
  const namesNow = async (): Promise<ReadonlyArray<unknown>> => {
    const { controls = [] } = await runActScript({ op: 'controls' });
    return controls.map((control) => control.name);
  };

  it('holds a plain box the page made clickable, and not the text or the box around it', async () => {
    document.body.innerHTML = `
      <p>Plain text</p>
      <div id="card" style="cursor: pointer">Pick a team <span style="cursor: pointer">now</span></div>
      <div style="cursor: pointer">Card <button>Open card</button></div>`;

    expect(await namesNow()).toEqual(['Pick a team now', 'Open card']);
  });

  it('goes on from the part in sight when it does not fit, and keeps the head of the page', async () => {
    document.body.innerHTML = Array.from(
      { length: 400 },
      (_, index) => `<button>Order ${index + 1}</button>`,
    ).join('');
    const buttons = [...document.querySelectorAll('button')];
    const first = await runActScript({ op: 'controls' });
    expect(first.controls).toHaveLength(200);
    expect(first.controls?.at(-1)?.name).toBe('Order 200');

    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      const index = this instanceof HTMLButtonElement ? buttons.indexOf(this) : 0;
      return new DOMRect(0, (index - 199) * 24, 100, 20);
    });
    const names = await namesNow();

    expect(names).toHaveLength(200);
    expect(names[0]).toBe('Order 1');
    expect(names).toContain('Order 200');
    expect(names.at(-1)).toBe('Order 349');
  });
});

describe('a field for a date or a time', () => {
  const write = async ({ text, to = '' }: { readonly text: string; readonly to?: string }) => {
    const { controls = [] } = await runActScript({ op: 'controls' });
    const ref = String(controls[0]?.ref ?? '');
    const { bound = '' } = await runActScript({ op: 'facts', ref, text, to });
    return runActScript({ op: 'type', ref, text, to, expect: bound });
  };

  beforeEach(() => {
    document.body.innerHTML = '<input type="date" id="due" aria-label="Due date">';
    showOnTop({ hit: byId({ id: 'due' }) });
  });

  it('takes a date and tells the page', async () => {
    byId({ id: 'due' }).addEventListener('change', () => pressed.push('change'));

    expect(await write({ text: '2027-01-31' })).toMatchObject({
      ok: true,
      field: { text: '2027-01-31', isAsTyped: true },
    });
    expect(pressed).toEqual(['change']);
  });

  it('keeps a date it holds until it is told to replace it', async () => {
    await write({ text: '2027-01-31' });

    expect(await write({ text: '2027-02-01' })).toMatchObject({ error: 'holds_text' });
    expect(await write({ text: '2027-02-01', to: 'all' })).toMatchObject({ ok: true });
  });
});
