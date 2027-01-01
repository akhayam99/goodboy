// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  runActScript as run,
  type ActScriptAnswer as Answer,
} from '../../__tests__/helpers/runActScript';

type NameParams = {
  readonly name: string;
};

type IdParams = {
  readonly id: string;
};

type FillParams = IdParams & {
  readonly value: string;
};

type TypeParams = NameParams & {
  readonly text: string;
  readonly to: string;
};

type LinkParams = {
  readonly link: Element;
};

type HitParams = {
  readonly hit: Element;
};

type HtmlParams = {
  readonly html: string;
};

type SaysParams = {
  readonly text: string;
};

type ActParams = NameParams & {
  readonly op: string;
  readonly between?: () => void;
};

const refOf = async ({ name }: NameParams): Promise<string> => {
  const { controls = [] } = await run({ op: 'controls' });
  return String(controls.find((control) => control.name === name)?.ref ?? '');
};

const factsOf = async ({ name }: NameParams): Promise<Answer> =>
  run({ op: 'facts', ref: await refOf({ name }) });

const act = async ({ op, name, between }: ActParams): Promise<Answer> => {
  const ref = await refOf({ name });
  const { bound = '' } = await run({ op: 'facts', ref });
  between?.();
  return run({ op, ref, expect: bound, text: 'Northwind 42', option: 'Paid' });
};

const byId = ({ id }: IdParams): HTMLElement => {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`no ${id}`);
  }
  return found;
};

const fill = ({ id, value }: FillParams): void => {
  Reflect.set(byId({ id }), 'value', value);
};

const showOnTop = ({ hit }: HitParams): void => {
  let owner = Object.getPrototypeOf(document);
  while (!Object.hasOwn(owner, 'elementFromPoint')) {
    owner = Object.getPrototypeOf(owner);
  }
  vi.spyOn(owner, 'elementFromPoint').mockReturnValue(hit);
};

const showHtml = ({ html }: HtmlParams): void => {
  document.body.innerHTML = html;
};

const showSays = ({ text }: SaysParams): void => byId({ id: 'says' }).replaceChildren(text);

const carriersOf = async ({ name }: NameParams): Promise<ReadonlyArray<unknown>> => {
  const { control } = await factsOf({ name });
  const carriers = control?.carriers;
  return Array.isArray(carriers) ? carriers : [];
};

const swapForTwin = ({ link }: LinkParams): void => {
  const twin = document.createElement('a');
  twin.id = link.id;
  twin.setAttribute('href', link.getAttribute('href') ?? '');
  link.replaceWith(twin);
  twin.append(...link.children);
};

const LONG = 'a'.repeat(400);

const FORM = `
  <form id="pay" method="post" action="/payouts">
    <input type="hidden" id="to" name="to" value="acct-441">
    <input id="off" name="off" value="v1" disabled>
    <input type="checkbox" id="tick" name="tick">
    <input type="file" id="file" name="file">
    <textarea id="memo" name="memo" aria-label="Memo">${LONG}</textarea>
    ${Array.from({ length: 70 }, (_, at) => `<input id="l${at}" name="l${at}" value="v${at}">`).join('')}
    <input id="note" name="note" aria-label="Note" value="x">
    <button id="send">Send payout</button>
  </form>
  <a id="orders" href="/orders">Orders</a>
  <select id="status" aria-label="Status"><option>Open</option><option>Paid</option></select>`;

const pressed: Array<string> = [];

beforeEach(() => {
  pressed.length = 0;
  document.head.innerHTML = '';
  document.body.innerHTML = FORM;
  showOnTop({ hit: document.body });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
  const styleOf = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      new Proxy(styleOf(element), {
        get: (style, key) => (key === 'opacity' ? '1' : Reflect.get(style, key)),
      }),
  );
  byId({ id: 'pay' }).addEventListener('submit', (event) => {
    event.preventDefault();
    pressed.push('submit');
  });
  byId({ id: 'orders' }).addEventListener('click', (event) => {
    event.preventDefault();
    pressed.push('orders');
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('what a yes covers', () => {
  it('presses the control it was read with', async () => {
    expect(await act({ op: 'click', name: 'Send payout' })).toMatchObject({ ok: true });
    expect(pressed).toEqual(['submit']);
  });

  it.each([
    ['a hidden field', () => fill({ id: 'to', value: 'acct-999' })],
    ['a disabled field', () => fill({ id: 'off', value: 'v2' })],
    ['a tick', () => Reflect.set(byId({ id: 'tick' }), 'checked', true)],
    ['the end of a long text', () => fill({ id: 'memo', value: `${LONG}b` })],
    ['a field past the ones shown', () => fill({ id: 'l69', value: 'other' })],
    ['the order of two fields', () => byId({ id: 'l1' }).after(byId({ id: 'l0' }))],
    ['the name of a field', () => byId({ id: 'l2' }).setAttribute('name', 'total')],
    ['a new hidden field', () => byId({ id: 'to' }).after(byId({ id: 'to' }).cloneNode())],
    ['a hook on the button', () => byId({ id: 'send' }).setAttribute('data-action', 'x#go')],
    ['the value of the button', () => byId({ id: 'send' }).setAttribute('value', 'all')],
    ['the encoding of the form', () => byId({ id: 'pay' }).setAttribute('enctype', 'text/plain')],
  ])('presses nothing after %s changed', async (_, between) => {
    const answer = await act({ op: 'click', name: 'Send payout', between });

    expect(answer.error).toBe('changed');
    expect(pressed).toEqual([]);
  });

  it('keeps the values out of what it hands back', async () => {
    const { bound = '' } = await factsOf({ name: 'Send payout' });

    expect(bound).toContain('print');
    expect(bound).not.toContain('acct-441');
    expect(bound).not.toContain('aaaa');
  });

  it('hands back a new random key for each read of the same page', async () => {
    const { bound: first = '' } = await factsOf({ name: 'Send payout' });
    const { bound: second = '' } = await factsOf({ name: 'Send payout' });

    expect(Object.keys(JSON.parse(first))).toEqual(['href', 'print']);
    expect(JSON.parse(first).print).toMatch(/^[0-9a-f]{32}$/);
    expect(JSON.parse(second).print).not.toBe(JSON.parse(first).print);
  });

  it('presses nothing with a key the page does not hold', async () => {
    const ref = await refOf({ name: 'Send payout' });
    const { bound = '' } = await run({ op: 'facts', ref });
    const forged = JSON.stringify({ ...JSON.parse(bound), print: '0'.repeat(32) });

    expect((await run({ op: 'click', ref, expect: forged })).error).toBe('changed');
    expect((await run({ op: 'click', ref })).error).toBeDefined();
    expect(pressed).toEqual([]);
  });

  it('forgets an old read once enough newer ones came', async () => {
    const ref = await refOf({ name: 'Send payout' });
    const { bound = '' } = await run({ op: 'facts', ref });
    for (let read = 0; read < 8; read += 1) {
      await run({ op: 'facts', ref });
    }

    expect((await run({ op: 'click', ref, expect: bound })).error).toBe('changed');
  });

  it('sees a form change its own attributes when two fields are named attributes', async () => {
    showHtml({
      html: `<form id="odd" method="post" action="/odd">
        <input name="attributes"><input name="attributes"><button>Send odd</button></form>`,
    });

    const answer = await act({
      op: 'click',
      name: 'Send odd',
      between: () => byId({ id: 'odd' }).setAttribute('enctype', 'text/plain'),
    });

    expect(answer.error).toBe('changed');
  });
});

describe('the page reacting to the press', () => {
  it.each(['pointerdown', 'mousedown', 'focus', 'mouseup'])(
    'does not click when %s moved the link',
    async (type) => {
      const link = byId({ id: 'orders' });
      link.addEventListener(type, () => link.setAttribute('href', '/account/close'));

      expect((await act({ op: 'click', name: 'Orders' })).error).toBe('changed');
      expect(pressed).toEqual([]);
    },
  );

  it.each(['focus', 'keydown'])('does not submit when %s changed a hidden field', async (type) => {
    byId({ id: 'note' }).addEventListener(type, () => {
      fill({ id: 'to', value: 'acct-999' });
    });

    expect((await act({ op: 'enter', name: 'Note' })).error).toBe('changed');
    expect(pressed).toEqual([]);
  });

  it('does not click when mousedown put something over the link', async () => {
    byId({ id: 'orders' }).addEventListener('mousedown', () => {
      const cover = document.createElement('div');
      showOnTop({ hit: cover });
    });

    expect((await act({ op: 'click', name: 'Orders' })).error).toBe('changed');
    expect(pressed).toEqual([]);
  });

  it('submits on Enter when nothing changed', async () => {
    expect(await act({ op: 'enter', name: 'Note' })).toMatchObject({ ok: true });
    expect(pressed).toEqual(['submit']);
  });

  it('does not pick an option when the focus changed the page', async () => {
    const status = byId({ id: 'status' });
    status.addEventListener('focus', () => status.setAttribute('data-action', 'x#go'));

    expect((await act({ op: 'choose', name: 'Status' })).error).toBe('changed');
    expect(Reflect.get(status, 'value')).toBe('Open');
  });
});

const HELD = 'The first line\nand the second';

const typeIn = async ({ name, text, to }: TypeParams): Promise<Answer> => {
  const ref = await refOf({ name });
  const { bound = '' } = await run({ op: 'facts', ref });
  return run({ op: 'type', ref, expect: bound, text, to });
};

const typeLikeTheEngine = (command: string, isShown: boolean, text = ''): boolean => {
  const field = document.activeElement;
  if (isShown || !(field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement)) {
    return false;
  }
  const [from, till] = [field.selectionStart ?? 0, field.selectionEnd ?? 0];
  const written = command === 'delete' ? '' : text;
  field.value = `${field.value.slice(0, from)}${written}${field.value.slice(till)}`;
  field.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
};

describe('typing in a field that holds text', () => {
  beforeEach(() => {
    showHtml({
      html: `<textarea id="about" aria-label="Description">${HELD}</textarea>
        <textarea id="empty" aria-label="Comment"></textarea>
        <input id="pass" type="password" aria-label="Phrase" value="hunter2">`,
    });
    byId({ id: 'pass' }).style.display = 'none';
    Object.defineProperty(Object.getPrototypeOf(document), 'execCommand', {
      configurable: true,
      value: typeLikeTheEngine,
    });
    Object.defineProperty(HTMLElement.prototype, 'isContentEditable', {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('contenteditable') === 'true';
      },
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(Object.getPrototypeOf(document), 'execCommand');
    Reflect.deleteProperty(HTMLElement.prototype, 'isContentEditable');
  });

  const heldIn = (id: string): unknown => Reflect.get(byId({ id }), 'value');

  it.each(['Northwind 42', '\n', ''])(
    'leaves it as it was when nobody said how: %j',
    async (text) => {
      expect((await typeIn({ name: 'Description', text, to: '' })).error).toBe('holds_text');
      expect(heldIn('about')).toBe(HELD);
    },
  );

  it('writes after what it holds and reads the whole field back', async () => {
    const { field } = await typeIn({ name: 'Description', text: '\nand a third', to: 'end' });

    expect(heldIn('about')).toBe(`${HELD}\nand a third`);
    expect(field).toEqual({
      text: `${HELD}\nand a third`,
      characters: HELD.length + 12,
      isAsTyped: true,
    });
  });

  it('keeps the line end before what it adds and does not call that a change', async () => {
    fill({ id: 'about', value: `${HELD}\n` });
    const { field } = await typeIn({ name: 'Description', text: 'and a third', to: 'end' });

    expect(heldIn('about')).toBe(`${HELD}\nand a third`);
    expect(field).toMatchObject({ isAsTyped: true });
  });

  it('leaves a rich field alone when all it holds is a picture', async () => {
    const rich = document.createElement('div');
    rich.setAttribute('contenteditable', 'true');
    rich.setAttribute('role', 'textbox');
    rich.setAttribute('aria-label', 'Summary');
    rich.innerHTML = '<img alt="">';
    byId({ id: 'about' }).after(rich);
    const ref = await refOf({ name: 'Summary' });
    const { bound = '', control } = await run({ op: 'facts', ref });

    expect(control).toMatchObject({ holds: 0, holdsMore: true });
    expect((await run({ op: 'type', ref, expect: bound, text: 'x', to: '' })).error).toBe(
      'holds_text',
    );
    expect(rich.innerHTML).toBe('<img alt="">');
  });

  it('hands back no field when the page drew it again', async () => {
    const comment = byId({ id: 'empty' });
    comment.addEventListener('input', () => comment.replaceWith(comment.cloneNode()));

    const answer = await typeIn({ name: 'Comment', text: 'Hello', to: '' });
    expect(answer.error).toBeUndefined();
    expect(answer.field).toBeUndefined();
  });

  it('writes in place of it only when told to', async () => {
    const { field } = await typeIn({ name: 'Description', text: 'Northwind 42', to: 'all' });

    expect(heldIn('about')).toBe('Northwind 42');
    expect(field).toMatchObject({ text: 'Northwind 42', isAsTyped: true });
  });

  it('empties it when told to', async () => {
    const { field } = await typeIn({ name: 'Description', text: '', to: 'all' });

    expect(heldIn('about')).toBe('');
    expect(field).toEqual({ text: '', characters: 0, isAsTyped: true });
  });

  it('types in an empty field with nothing to say about it', async () => {
    expect(await typeIn({ name: 'Comment', text: 'Hello', to: '' })).toMatchObject({
      field: { text: 'Hello' },
    });
  });

  it('says what is really there when the page changed what was typed', async () => {
    const comment = byId({ id: 'empty' });
    comment.addEventListener('input', () => fill({ id: 'empty', value: 'Hel' }));

    expect((await typeIn({ name: 'Comment', text: 'Hello', to: '' })).field).toEqual({
      text: 'Hel',
      characters: 3,
      isAsTyped: false,
    });
  });

  it('keeps the spaces around a text and says when the page changed one', async () => {
    const { field } = await typeIn({ name: 'Comment', text: '  a\nb \n', to: '' });
    expect(field).toEqual({ text: '  a\nb \n', characters: 7, isAsTyped: true });

    byId({ id: 'about' }).addEventListener('input', () => fill({ id: 'about', value: 'a b' }));
    const changed = await typeIn({ name: 'Description', text: 'a\nb', to: 'all' });
    expect(changed.field).toEqual({ text: 'a b', characters: 3, isAsTyped: false });
  });

  it('sends a bounded text with its real length', async () => {
    fill({ id: 'about', value: 'a'.repeat(600_000) });
    const ref = await refOf({ name: 'Description' });
    const { controls = [] } = await run({ op: 'controls', ref });
    const { control } = await run({ op: 'facts', ref });

    expect(controls[0]).toMatchObject({ holds: 600_000, value: 'a'.repeat(64_000) });
    expect(control).toMatchObject({ holds: 600_000, whole: 'a'.repeat(64_000) });
  });

  it('gives no text of a control that is no longer on screen', async () => {
    const ref = await refOf({ name: 'Description' });
    byId({ id: 'about' }).style.visibility = 'hidden';

    expect(await run({ op: 'controls', ref })).toMatchObject({ error: 'gone' });
  });

  it('gives all the text of one control and says how much the list left out', async () => {
    fill({ id: 'about', value: LONG });
    const { controls: listed = [] } = await run({ op: 'controls' });
    const about = listed.find((control) => control.name === 'Description');
    const ref = String(about?.ref);
    const { controls: whole = [] } = await run({ op: 'controls', ref });

    expect(about).toMatchObject({ holds: 400, value: 'a'.repeat(200) });
    expect(whole).toHaveLength(1);
    expect(whole[0]).toMatchObject({ ref, value: LONG });
  });

  it('never gives the text or the length of a password', async () => {
    byId({ id: 'pass' }).style.display = '';
    const ref = await refOf({ name: 'Phrase' });
    const { controls = [] } = await run({ op: 'controls', ref });

    expect(controls[0]).toMatchObject({ holds: 0, value: '' });
  });

  it('says a control that left is gone', async () => {
    const ref = await refOf({ name: 'Comment' });
    byId({ id: 'empty' }).remove();

    expect((await run({ op: 'controls', ref })).error).toBe('gone');
  });
});

describe('a control that works before the click', () => {
  beforeEach(() => {
    document.body.insertAdjacentHTML(
      'beforeend',
      '<div id="tab" role="tab" aria-selected="false" tabindex="0">Invoices</div>',
    );
    byId({ id: 'tab' }).addEventListener('click', () => pressed.push('tab'));
  });

  it.each(['pointerdown', 'mousedown', 'focus'])(
    'is done and not clicked when %s flipped its own state',
    async (type) => {
      const tab = byId({ id: 'tab' });
      tab.addEventListener(type, () => tab.setAttribute('aria-selected', 'true'));

      expect(await act({ op: 'click', name: 'Invoices' })).toMatchObject({
        ok: true,
        isChanged: true,
      });
      expect(pressed).toEqual([]);
    },
  );

  it('is done and not clicked when its own popup covered it', async () => {
    byId({ id: 'tab' }).addEventListener('mousedown', () => {
      const cover = document.createElement('div');
      showOnTop({ hit: cover });
    });

    expect(await act({ op: 'click', name: 'Invoices' })).toMatchObject({ ok: true });
    expect(pressed).toEqual([]);
  });

  it('is done and not clicked when keydown flipped its own state', async () => {
    const tab = byId({ id: 'tab' });
    tab.addEventListener('keydown', () => tab.setAttribute('aria-selected', 'true'));

    expect(await act({ op: 'enter', name: 'Invoices' })).toMatchObject({ ok: true });
    expect(pressed).toEqual([]);
  });

  it('is never called done when only the click would have sent the form', async () => {
    const send = byId({ id: 'send' });
    send.addEventListener('mousedown', () => send.setAttribute('aria-pressed', 'true'));

    expect((await act({ op: 'click', name: 'Send payout' })).error).toBe('changed');
    expect(pressed).toEqual([]);
  });

  it('keeps the focus where it was when the page cancelled mousedown', async () => {
    const note = byId({ id: 'note' });
    note.focus();
    byId({ id: 'tab' }).addEventListener('mousedown', (event) => event.preventDefault());

    expect(await act({ op: 'click', name: 'Invoices' })).toMatchObject({ ok: true });
    expect(document.activeElement).toBe(note);
    expect(pressed).toEqual(['tab']);
  });
});

describe('a control inside another one', () => {
  const OPENER = '<span aria-expanded="false" aria-label="Peek" id="inner">More</span>';

  it.each([
    [
      'a submit button',
      `<form method="post" action="https://acme.test/payouts"><button aria-label="Send payout">${OPENER}</button></form>`,
      { tag: 'button', name: 'Send payout', isSubmit: true, form: { method: 'post' } },
    ],
    [
      'a link to another site in a new tab',
      `<a href="https://northwind.test/x" target="_blank" download>${OPENER}</a>`,
      { tag: 'a', href: 'https://northwind.test/x', target: '_blank', hasDownload: true },
    ],
    [
      'a link that deletes',
      `<a href="https://acme.test/account/delete" data-method="delete">${OPENER}</a>`,
      { tag: 'a', href: 'https://acme.test/account/delete', hasHook: true },
    ],
    [
      'a button made of a role',
      `<div role="button" aria-label="Delete">${OPENER}</div>`,
      { tag: 'div', role: 'button', name: 'Delete' },
    ],
    [
      'a drawn link',
      `<svg><a href="https://northwind.test/x"><g aria-expanded="false" aria-label="Peek"></g></a></svg>`,
      { tag: 'a', href: 'https://northwind.test/x' },
    ],
    ['a summary', `<details><summary>${OPENER}</summary></details>`, { tag: 'summary' }],
  ])('carries the facts of %s', async (_, html, expected) => {
    showHtml({ html });

    expect(await carriersOf({ name: 'Peek' })).toMatchObject([expected]);
  });

  it('carries every one around it, the nearest first', async () => {
    showHtml({
      html: `<a href="https://acme.test/orders"><button type="button">${OPENER}</button></a>`,
    });

    expect(await carriersOf({ name: 'Peek' })).toMatchObject([
      { tag: 'button', isSubmit: false },
      { tag: 'a', href: 'https://acme.test/orders' },
    ]);
  });

  it('carries the link around the host of a shadow root', async () => {
    showHtml({ html: '<a href="https://northwind.test/x"><div id="host"></div></a>' });
    byId({ id: 'host' }).attachShadow({ mode: 'open' }).innerHTML = OPENER;

    expect(await carriersOf({ name: 'Peek' })).toMatchObject([
      { tag: 'a', href: 'https://northwind.test/x' },
    ]);
  });

  it('carries nothing when it stands alone', async () => {
    const { control } = await factsOf({ name: 'Send payout' });

    expect(control?.carriers).toEqual([]);
  });

  it('is judged by the button and not by the label around both', async () => {
    showHtml({
      html: `<label for="far"><button type="button">${OPENER}</button></label><input id="far">`,
    });
    const { control } = await factsOf({ name: 'Peek' });

    expect(control).toMatchObject({ isForwarded: false, type: '' });
    expect(control?.carriers).toMatchObject([{ tag: 'button' }]);
  });

  it('finds what is around it in a form whose fields hide the way up', async () => {
    showHtml({
      html: `<a href="https://northwind.test/x"><div><form><input name="parentNode"><input name="matches">${OPENER}</form></div></a>`,
    });

    expect(await carriersOf({ name: 'Peek' })).toMatchObject([{ tag: 'a' }]);
  });

  it.each([
    [
      'moved to another address',
      ({ link }: LinkParams) => link.setAttribute('href', '/account/delete'),
    ],
    ['was replaced by its twin', swapForTwin],
  ])('presses nothing when the link around it %s', async (_, change) => {
    showHtml({ html: `<a id="around" href="/orders">${OPENER}</a>` });
    byId({ id: 'inner' }).addEventListener('click', () => pressed.push('inner'));

    const answer = await act({
      op: 'click',
      name: 'Peek',
      between: () => change({ link: byId({ id: 'around' }) }),
    });

    expect(answer.error).toBe('changed');
    expect(pressed).toEqual([]);
  });
});

describe('a password field on the page', () => {
  const showPassword = () => {
    document.body.insertAdjacentHTML('beforeend', '<input type="password">');
  };

  it.each([
    ['outline', 'Orders'],
    ['click', 'Orders'],
    ['enter', 'Note'],
    ['choose', 'Status'],
    ['type', 'Note'],
    ['scroll', 'Orders'],
  ])('stops %s right before it', async (op, name) => {
    expect((await act({ op, name, between: showPassword })).error).toBe('sign_in');
    expect(pressed).toEqual([]);
  });

  it('stops a click whose own mousedown brought it up', async () => {
    byId({ id: 'orders' }).addEventListener('mousedown', showPassword);

    expect((await act({ op: 'click', name: 'Orders' })).error).toBe('sign_in');
    expect(pressed).toEqual([]);
  });
});

describe('the facts of a control', () => {
  it('calls a field secret by its id alone', async () => {
    document.body.innerHTML =
      '<input id="otp" aria-label="Digits" value="123456"><input id="plain" aria-label="City">';

    expect((await factsOf({ name: 'Digits' })).control).toMatchObject({
      isSecret: true,
      value: '',
    });
    expect((await factsOf({ name: 'City' })).control?.isSecret).toBe(false);
  });

  it('gives a link the target of the base unless it has its own', async () => {
    document.head.innerHTML = '<base target="_blank">';
    document.body.insertAdjacentHTML('beforeend', '<a href="/own" target="_self">Own</a>');

    expect((await factsOf({ name: 'Orders' })).control?.target).toBe('_blank');
    expect((await factsOf({ name: 'Own' })).control?.target).toBe('_self');
  });
});

describe('the answer after an act', () => {
  it.each([
    ['click', 'Orders'],
    ['scroll', 'Orders'],
  ])('comes back from %s with no timer left to wait for', async (op, name) => {
    const timer = vi.spyOn(globalThis, 'setTimeout');

    expect(await act({ op, name })).toMatchObject({ ok: true });
    expect(timer).not.toHaveBeenCalled();
  });
});

describe('a page on another site', () => {
  it('answers away to everything but the release of an outline', async () => {
    showHtml({ html: '<button>Open filters</button>' });
    const site = 'https://northwind.test';

    for (const op of ['controls', 'facts', 'page', 'outline', 'click', 'type', 'scroll', 'hold']) {
      expect(await run({ op, site }), op).toEqual({ error: 'away' });
    }
    expect((await run({ op: 'leave', site })).error).toBeUndefined();
    expect((await run({ op: 'release', site })).error).toBeUndefined();
  });
});

describe('what typing would change', () => {
  const changeOf = async (text: string, to: string): Promise<Answer['control']> => {
    document.body.innerHTML = '<textarea id="about" aria-label="About">one two three</textarea>';
    const ref = await refOf({ name: 'About' });
    return (await run({ op: 'facts', ref, text, to })).control;
  };

  it('counts only the characters the field did not hold', async () => {
    expect(await changeOf('one two four three', 'all')).toMatchObject({ adds: 5 });
    expect(await changeOf(' and four', 'end')).toMatchObject({ adds: 9 });
  });
});

describe('a button that names its own way to send', () => {
  const saveOf = async (html: string): Promise<unknown> => {
    document.body.innerHTML = html;
    return (await factsOf({ name: 'Save' })).control;
  };

  it('is told apart from a plain one', async () => {
    expect(await saveOf('<button data-method="delete">Save</button>')).toMatchObject({
      hasMethod: true,
    });
    expect(await saveOf('<button onclick="go()">Save</button>')).toMatchObject({
      hasMethod: false,
    });
  });
});

describe('what stands around a control', () => {
  it('names the buttons and says whether a text field is beside it', async () => {
    document.body.innerHTML =
      '<div role="dialog"><textarea aria-label="Reply text"></textarea><button type="button">Cancel</button><button type="button">Reply</button></div><button>Close</button>';

    expect((await factsOf({ name: 'Cancel' })).control?.surround).toEqual({
      hasField: true,
      isInDialog: true,
      isPartlyRead: false,
      says: '',
      langs: [],
      buttons: ['Cancel', 'Reply'],
    });
    expect((await factsOf({ name: 'Close' })).control?.surround).toEqual({
      hasField: false,
      isInDialog: false,
      isPartlyRead: false,
      says: '',
      langs: [],
      buttons: [],
    });
  });

  it('reads what a dialog says, without the names of its buttons', async () => {
    document.body.innerHTML =
      '<div role="dialog"><h2>Are you sure?</h2><p>This will delete the request.</p><button type="button">Yes</button></div>';

    expect((await factsOf({ name: 'Yes' })).control?.surround).toMatchObject({
      isInDialog: true,
      says: 'Are you sure? This will delete the request.',
    });
  });

  it('reads the name of a dialog and the words inside its own elements', async () => {
    document.body.innerHTML =
      '<div role="dialog" aria-label="Delete Harborline"><div id="host"></div><button>Yes</button></div>';
    const host = document.querySelector('#host');
    if (host === null) {
      throw new Error('no host');
    }
    host.attachShadow({ mode: 'open' }).innerHTML = '<p>All 40 orders go too.</p>';

    expect((await factsOf({ name: 'Yes' })).control?.surround).toMatchObject({
      isPartlyRead: false,
      says: 'Delete Harborline All 40 orders go too.',
    });
  });

  it('says when a dialog is too long to read whole, or speaks another language', async () => {
    document.body.innerHTML = `<div role="dialog"><p>${'word '.repeat(1_200)}</p><button>Yes</button></div>`;
    expect((await factsOf({ name: 'Yes' })).control?.surround).toMatchObject({
      isPartlyRead: true,
    });

    document.body.innerHTML =
      '<div lang="EN" role="dialog"><p lang="ja">Northwind</p><button lang="nl">Yes</button></div>';
    expect((await factsOf({ name: 'Yes' })).control).toMatchObject({
      langs: ['nl', 'en'],
      surround: { langs: ['en', 'ja', 'nl'] },
    });
  });

  it('presses nothing once the words of the dialog changed', async () => {
    document.body.innerHTML =
      '<div role="dialog"><p>Leave in <b>9</b> seconds?</p><button type="button">Yes</button></div>';
    const { bound = '', control } = await factsOf({ name: 'Yes' });
    const outline = () => run({ op: 'click', ref: String(control?.ref), expect: bound });
    const [count, words] = [document.querySelector('b'), document.querySelector('p')];
    if (count === null || words === null) {
      throw new Error('no dialog');
    }
    count.textContent = '8';
    expect(await outline()).not.toEqual({ error: 'changed' });

    words.lang = 'ja';
    expect(await outline()).toEqual({ error: 'changed' });
    words.removeAttribute('lang');
    expect(await outline()).not.toEqual({ error: 'changed' });
    words.textContent = 'Delete Harborline?';
    expect(await outline()).toEqual({ error: 'changed' });

    words.textContent = 'Leave this page?';
    const pressed: Array<string> = [];
    const yes = document.querySelector('button');
    yes?.addEventListener('click', () => pressed.push('yes'));
    yes?.addEventListener('pointerdown', () => {
      words.textContent = 'Delete Harborline?';
    });
    expect(await act({ op: 'click', name: 'Yes' })).toEqual({ error: 'changed' });
    expect(pressed).toEqual([]);
  });

  it.each([
    ['Pay 40 EUR to Cascadia?', 'Pay 4000 EUR to Cascadia?'],
    ['Pay $40?', 'Pay $4,000?'],
    ['Pay $ 40 s', 'Pay $ 400 s'],
    ['Pay 4,000 s', 'Pay 40,000 s'],
    ['Pay 40 to Cascadia?', 'Pay 4000 to Cascadia?'],
    ['Transfer 40 SEK now?', 'Transfer 400 SEK now?'],
    ['Transfer $40 m?', 'Transfer $400 m?'],
    ['Buy 40 minutes of calls?', 'Buy 400 minutes of calls?'],
    ['Delete 3 orders?', 'Delete 300 orders?'],
    ['Invite Northwind at 10:00?', 'Invite Northwind at 11:00?'],
    ['Delete in 9 seconds 3 orders?', 'Delete in 8 seconds 300 orders?'],
  ])('stops the press when "%s" turned into "%s"', async (before, after) => {
    showHtml({
      html: `<div role="dialog"><p id="says">${before}</p><button type="button">OK</button></div>`,
    });

    expect(
      await act({ op: 'click', name: 'OK', between: () => showSays({ text: after }) }),
    ).toEqual({
      error: 'changed',
    });
    expect(
      await act({ op: 'enter', name: 'OK', between: () => showSays({ text: before }) }),
    ).toEqual({
      error: 'changed',
    });
  });

  it.each([
    ['Leave in 9 seconds?', 'Leave in 8 seconds?'],
    ['Leave? (10s)', 'Leave? (9s)'],
    ['Leave? 30 sec', 'Leave? 5 sec'],
    ['Your session ends in 5 minutes', 'Your session ends in 4 minutes'],
    ['Your session ends in 1 min 2 s.', 'Your session ends in 0 min 58 s.'],
    ['The offer ends in 4:59.', 'The offer ends in 0:07.'],
    ['04:59 left', '04:58 left'],
    ['Esci tra 10 secondi?', 'Esci tra 9 secondi?'],
    ['Abmeldung in 10 Sekunden', 'Abmeldung in 9 Sekunden'],
    ['Sortie dans 2 minutes', 'Sortie dans 1 minute'],
    ['Sales en 10 segundos', 'Sales en 9 segundos'],
    ['Sair em 10 segundos', 'Sair em 9 segundos'],
  ])('goes on when only a clock went from "%s" to "%s"', async (before, after) => {
    showHtml({
      html: `<div role="dialog"><p id="says">${before}</p><button type="button" id="ok">OK</button></div>`,
    });
    byId({ id: 'ok' }).addEventListener('click', () => pressed.push('ok'));
    showOnTop({ hit: byId({ id: 'ok' }) });

    const answer = await act({ op: 'click', name: 'OK', between: () => showSays({ text: after }) });

    expect(answer).toMatchObject({ ok: true });
    expect(pressed).toEqual(['ok']);
  });

  it('knows a form in a dialog from one on the page', async () => {
    const form =
      '<form><textarea aria-label="Reply text"></textarea><button type="button">Close</button></form>';
    document.body.innerHTML = form;
    expect((await factsOf({ name: 'Close' })).control?.surround).toMatchObject({
      hasField: true,
      isInDialog: false,
    });

    document.body.innerHTML = `<div role="dialog">${form}</div>`;
    expect((await factsOf({ name: 'Close' })).control?.surround).toMatchObject({
      hasField: true,
      isInDialog: true,
    });
  });

  it('counts no password as a text field', async () => {
    document.body.innerHTML =
      '<form><input id="otp" aria-label="Digits"><button type="button">Cancel</button></form>';

    expect((await factsOf({ name: 'Cancel' })).control?.surround).toMatchObject({
      hasField: false,
    });
  });
});

describe('the pointer over the page', () => {
  const drawn = (): ReadonlyArray<HTMLElement> => [
    ...document.querySelectorAll<HTMLElement>('html > div[aria-hidden=true]'),
  ];
  const store = 'store-pointer';
  const point = async (name: string): Promise<void> => {
    const { controls = [] } = await run({ op: 'controls', store });
    const ref = String(controls.find((control) => control.name === name)?.ref);
    const { bound = '' } = await run({ op: 'facts', ref, store });
    expect(await run({ op: 'outline', ref, expect: bound, store })).toEqual({ ok: true });
  };

  afterEach(async () => {
    await run({ op: 'leave', store });
  });

  it('stays on what was pressed, out of the way of the mouse, and leaves when told', async () => {
    await point('Orders');

    const [arrow, ...others] = drawn();
    expect(others).toEqual([]);
    expect(arrow?.style.pointerEvents).toBe('none');
    expect(arrow?.style.transform).toBe('translate(50px,14px)');

    await run({ op: 'leave', store });
    expect(drawn()).toEqual([]);
  });

  it('sets off again from where it was, also after it left', async () => {
    await point('Orders');
    await run({ op: 'leave', store });
    const moves: string[] = [];
    const append = Element.prototype.append;
    vi.spyOn(document.documentElement, 'append').mockImplementation((...nodes) => {
      moves.push(
        ...nodes.flatMap((node) => (node instanceof HTMLElement ? node.style.transform : [])),
      );
      append.apply(document.documentElement, nodes);
    });

    await point('Note');

    expect(moves).toContain('translate(50px,14px)');
  });

  it('rises over a dialog of the page', async () => {
    const show = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'showPopover', {
      value: show,
      configurable: true,
    });

    await point('Note');

    expect(show).toHaveBeenCalledTimes(2);
    expect(drawn().map((host) => host.getAttribute('popover'))).toEqual(['manual', 'manual']);
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
  });

  it('keeps a mark on the field it types in and has one pointer at most', async () => {
    await point('Orders');
    await point('Note');

    expect(drawn()).toHaveLength(2);
  });

  it('does not travel for a person who asked for less motion', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));

    await point('Orders');

    expect(drawn()[0]?.style.transition).toBe('none');
  });

  it('fades by itself when nothing happens', async () => {
    const wait = globalThis.setTimeout.bind(globalThis);
    vi.stubGlobal('setTimeout', (run: () => void, ms: number) => wait(run, ms === 5000 ? 20 : ms));

    await point('Orders');
    expect(drawn()).toHaveLength(1);
    await new Promise<void>((done) => {
      wait(() => done(), 60);
    });

    expect(drawn()).toEqual([]);
  });
});
