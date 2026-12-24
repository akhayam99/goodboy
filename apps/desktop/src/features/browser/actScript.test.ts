// @vitest-environment happy-dom
import { readFileSync } from 'fs';
import { join } from 'path';
import { runInThisContext } from 'vm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ACT_DIR = join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'browser', 'act');

const LIVE = readFileSync(join(ACT_DIR, 'live.rs'), 'utf8');

const SCRIPT = [
  ...LIVE.slice(LIVE.indexOf('const ACT_SCRIPT'), LIVE.indexOf('static NEXT_ASK')).matchAll(
    /include_str!\("([^"]+)"\)/g,
  ),
]
  .map((match) => readFileSync(join(ACT_DIR, match[1] ?? ''), 'utf8'))
  .join('\n');

const SECRETS = JSON.stringify([{ words: ['otp'], prefix: false }]);

type Answer = {
  readonly error?: string;
  readonly bound?: string;
  readonly isChanged?: boolean;
  readonly control?: Readonly<Record<string, unknown>> | null;
  readonly controls?: ReadonlyArray<Readonly<Record<string, unknown>>>;
};

type RunParams = {
  readonly op: string;
  readonly ref?: string;
  readonly expect?: string;
  readonly text?: string;
  readonly option?: string;
  readonly site?: string;
};

type Runner = (
  op: string,
  ref: string,
  text: string,
  option: string,
  to: string,
  expected: string,
  deadline: string,
  secrets: string,
  site: string,
) => Promise<string>;

type NameParams = {
  readonly name: string;
};

type IdParams = {
  readonly id: string;
};

type FillParams = IdParams & {
  readonly value: string;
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

type ActParams = NameParams & {
  readonly op: string;
  readonly between?: () => void;
};

const RUNNER: Runner = runInThisContext(
  `(async (op, ref, text, option, to, expect, deadline, secrets, site) => {\n${SCRIPT}\n})`,
);

const run = async ({
  op,
  ref = '',
  expect: expected = '',
  text = '',
  option = '',
  site = location.origin,
}: RunParams): Promise<Answer> =>
  JSON.parse(await RUNNER(op, ref, text, option, 'down', expected, '0', SECRETS, site));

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
    expect((await run({ op: 'release', site })).error).toBeUndefined();
  });
});
