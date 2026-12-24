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
  readonly control?: Readonly<Record<string, unknown>> | null;
  readonly controls?: ReadonlyArray<Readonly<Record<string, unknown>>>;
};

type RunParams = {
  readonly op: string;
  readonly ref?: string;
  readonly expect?: string;
  readonly text?: string;
  readonly option?: string;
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

type ActParams = NameParams & {
  readonly op: string;
  readonly between?: () => void;
};

const RUNNER: Runner = runInThisContext(
  `(async (op, ref, text, option, to, expect, deadline, secrets) => {\n${SCRIPT}\n})`,
);

const run = async ({
  op,
  ref = '',
  expect: expected = '',
  text = '',
  option = '',
}: RunParams): Promise<Answer> =>
  JSON.parse(await RUNNER(op, ref, text, option, 'down', expected, '0', SECRETS));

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
  document.elementFromPoint = () => document.body;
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

  it('still tells a change apart on a page with no subtle crypto', async () => {
    vi.stubGlobal('crypto', { getRandomValues: crypto.getRandomValues.bind(crypto) });

    expect(await act({ op: 'click', name: 'Send payout' })).toMatchObject({ ok: true });
    const changed = await act({
      op: 'click',
      name: 'Send payout',
      between: () => fill({ id: 'to', value: 'acct-442' }),
    });

    expect(changed.error).toBe('changed');
    expect(pressed).toEqual(['submit']);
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
      document.elementFromPoint = () => cover;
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
