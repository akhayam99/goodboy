// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  runActScript as run,
  type ActScriptAnswer as Answer,
} from '../../__tests__/helpers/runActScript';

type HtmlParams = {
  readonly html: string;
};

type IdParams = {
  readonly id: string;
};

type PressParams = {
  readonly op?: string;
  readonly between?: () => void;
};

type Reading = {
  readonly says: string;
  readonly near: string;
  readonly isPartlyRead: boolean;
  readonly langs: ReadonlyArray<string>;
  readonly money: string;
  readonly access: string;
  readonly hasLoneContact: boolean;
};

const GO_ON = '<button type="button" id="go">Continue</button>';

const byId = ({ id }: IdParams): HTMLElement => {
  const found = document.getElementById(id);
  if (found === null) {
    throw new Error(`no ${id}`);
  }
  return found;
};

const refOfGoOn = async (): Promise<string> => {
  const { controls = [] } = await run({ op: 'controls' });
  return String(controls.find(({ name }) => name === 'Continue')?.ref ?? '');
};

const isReading = (value: unknown): value is Reading =>
  typeof value === 'object' && value !== null && 'says' in value && 'money' in value;

const readingOf = async ({ html }: HtmlParams): Promise<Reading> => {
  document.body.innerHTML = html;
  const { control } = await run({ op: 'facts', ref: await refOfGoOn(), isPageRead: true });
  const reading = control?.reading;
  if (!isReading(reading)) {
    throw new Error('no reading');
  }
  return reading;
};

const pressed: Array<string> = [];

const press = async ({ op = 'click', between }: PressParams): Promise<Answer> => {
  const ref = await refOfGoOn();
  const { bound = '' } = await run({ op: 'facts', ref, isPageRead: true });
  between?.();
  return run({ op, ref, expect: bound, isPageRead: true, isAsked: true });
};

beforeEach(() => {
  pressed.length = 0;
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 20));
  const styleOf = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (element) =>
      new Proxy(styleOf(element), {
        get: (style, key) => (key === 'opacity' ? '1' : Reflect.get(style, key)),
      }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('what a page says of money and access', () => {
  it.each([
    ['five plain steps', '<h1>Step 2 of 5</h1><form><label>Title <input></label>'],
    ['an account in a link of the nav', '<nav><a href="/me">Account</a></nav><p>Step 2 of 5</p>'],
    ['orders in a button of the header', '<header><button>Orders</button></header><p>Title</p>'],
    ['a plan in a link of the footer', '<footer><a href="/plans">Plans</a></footer><p>Title</p>'],
    ['a floor plan', '<p>Upload the floor plan of the office</p>'],
    ['in order to', '<p>Pick a colour in order to go on</p>'],
    ['a total of something', '<p>Total 12 rows</p>'],
    ['a total with no number', '<p>Rows in total</p>'],
    ['a sort order', '<label>Sort order <input></label><p>Order by date</p>'],
    ['a lesson plan', '<h2>Lesson plan</h2>'],
    ['wheelchair access', '<p>Is there wheelchair access?</p>'],
    ['a business card', '<p>Scan a business card</p>'],
    ['plain numbers', '<p>Step 3 of 5, 42 rows, 10:30, 3.5 MB, 80%</p>'],
    ['what is typed', '<form><input aria-label="Note" value="Total 240 EUR"></form>'],
    [
      'what nobody sees',
      '<p style="display:none">Total 240 EUR</p><p style="visibility:hidden">Your account</p>',
    ],
    ['an option nobody picked', '<select><option>Blue</option><option>Card</option></select>'],
  ])('hears none in %s', async (_, html) => {
    expect(await readingOf({ html: `${html}${GO_ON}` })).toMatchObject({
      money: '',
      access: '',
      isPartlyRead: false,
      hasLoneContact: false,
    });
  });

  it.each([
    ['a line', '<p>Total 240 EUR</p>', 'Total 240 EUR'],
    ['a total with no currency', '<p>Total 240</p>', 'Total 240'],
    ['the last of two totals', '<p>Total rows 12, total 240</p>', 'Total rows 12, total 240'],
    ['an aside', '<aside><p>Total 240 EUR</p></aside>', 'Total 240 EUR'],
    ['a footer', '<footer><p>Total 240 EUR</p></footer>', 'Total 240 EUR'],
    ['a link of the nav', '<nav><a href="/x">Basket $40</a></nav>', 'Basket $40'],
    ['output', '<output>240 EUR</output>', '240 EUR'],
    ['a fixed field', '<input aria-label="Sum" readonly value="\u20ac 240">', 'Sum \u20ac 240'],
    ['a picked option', '<select><option selected>Pro, 12 USD</option></select>', 'Pro, 12 USD'],
    ['two boxes', '<div>Total</div><div>240 EUR</div>', 'Total 240 EUR'],
    ['three boxes', '<p>To pay</p><p>240</p><p>EUR</p>', '240 EUR'],
    ['inline parts', '<p>Total <b style="display:inline">240</b> EUR</p>', 'Total 240 EUR'],
    ['a word', '<p>Visa card ending 4242</p>', 'Visa card ending 4242'],
    ['a field name', '<input placeholder="IBAN">', 'IBAN'],
    ['a hidden label', '<p aria-hidden="true">Total 240 EUR</p>', 'Total 240 EUR'],
    ['Italian', '<p>Riepilogo della fattura</p>', 'Riepilogo della fattura'],
    ['German', '<p>Ihre Bestellung</p>', 'Ihre Bestellung'],
    ['French', '<p>Votre commande</p>', 'Votre commande'],
    ['Spanish', '<p>Su suscripci\u00f3n</p>', 'Su suscripci\u00f3n'],
    ['Portuguese', '<p>Sua assinatura</p>', 'Sua assinatura'],
    ['a plan beside a floor plan', '<p>Floor plan</p><p>Your plan</p>', 'Your plan'],
  ])('quotes the money it finds in %s', async (_, html, money) => {
    expect(await readingOf({ html: `${html}${GO_ON}` })).toMatchObject({ money });
  });

  it.each([
    [
      '<p>Northwind <b style="display:inline">wants access</b> to your account</p>',
      'Northwind wants access to your account',
    ],
    ['<p>Autorizzazioni e permessi</p>', 'Autorizzazioni e permessi'],
    ['<p>Zugriff auf Ihre Daten</p>', 'Zugriff auf Ihre Daten'],
    ['<p>Acc\u00e8s \u00e0 vos donn\u00e9es</p>', 'Acc\u00e8s \u00e0 vos donn\u00e9es'],
    ['<p>Permisos</p>', 'Permisos'],
    ['<p>Permiss\u00f5es</p>', 'Permiss\u00f5es'],
  ])('quotes the access of %s', async (html, access) => {
    expect(await readingOf({ html: `${html}${GO_ON}` })).toMatchObject({ access });
  });

  it('counts no name of a link outside the form, wherever the button stands', async () => {
    const link = '<a href="/me">Your account</a>';
    expect((await readingOf({ html: `<footer>${link}${GO_ON}</footer>` })).access).toBe('');
    expect((await readingOf({ html: `<footer>${link}</footer>${GO_ON}` })).access).toBe('');
  });

  it('cuts a long quote around the sign', async () => {
    const { money } = await readingOf({
      html: `<p>${'word '.repeat(60)}Total 240 EUR ${'word '.repeat(60)}</p>${GO_ON}`,
    });

    expect(money).toContain('240 EUR');
    expect(money.length).toBeLessThanOrEqual(80);
  });
});

describe('how much of a page is read', () => {
  it('reads twenty thousand letters and says when there is one more', async () => {
    const room = 20_000;
    const plain = await readingOf({ html: `<p>${'a'.repeat(room)}</p>${GO_ON}` });
    const over = await readingOf({ html: `<p>${'a'.repeat(room + 1)}</p>${GO_ON}` });

    expect(plain).toMatchObject({ isPartlyRead: false });
    expect(plain.says).toHaveLength(20_000);
    expect(over).toMatchObject({ isPartlyRead: true });
  });

  it('finds money past the part it hands back', async () => {
    const { money } = await readingOf({
      html: `<p>${'word '.repeat(6_000)}</p><p>Total 240 EUR</p>${GO_ON}`,
    });
    expect(money).toBe('Total 240 EUR');
  });

  it.each([
    ['a frame of another site', '<iframe></iframe>', true],
    ['an element that keeps its words', '<pay-box></pay-box>', true],
    ['an icon', '<my-icon><svg></svg></my-icon>', false],
  ])('knows that %s %s is not read: %s', async (_, html, isPartlyRead) => {
    const frame = HTMLIFrameElement.prototype;
    vi.spyOn(frame, 'contentDocument', 'get').mockReturnValue(null);
    expect(await readingOf({ html: `${html}${GO_ON}` })).toMatchObject({ isPartlyRead });
  });

  it('hears the languages of the page and not those of a switch in the header', async () => {
    const { langs } = await readingOf({
      html: `<header><a href="/ja" lang="ja">\u65e5\u672c</a></header><p lang="NL">Titel</p>${GO_ON}`,
    });
    expect(langs).toEqual(['nl']);
  });

  it('reads the form by itself only when the form says something', async () => {
    const around = '<p>Delete order 42?</p>';
    const spoken = await readingOf({ html: `${around}<form><p>Title</p>${GO_ON}</form>` });
    const silent = await readingOf({ html: `${around}<form>${GO_ON}</form>` });

    expect(spoken.near).toBe('Title\nContinue');
    expect(silent.near).toBe('');
    expect(silent.says).toContain('Delete order 42?');
  });
});

describe('a form that asks who you are', () => {
  it.each([
    ['<input type="email" aria-label="Work address">'],
    ['<input type="tel" aria-label="Number">'],
    ['<input autocomplete="username" aria-label="Name">'],
    ['<label>E-mail <input></label>'],
    ['<label>Telefono <input></label>'],
    ['<input name="user" placeholder="Benutzername">'],
    ['<input type="search" aria-label="Search"><input type="email" aria-label="Email">'],
  ])('is known by its only text field %s', async (field) => {
    expect(await readingOf({ html: `<form>${field}${GO_ON}</form>` })).toMatchObject({
      hasLoneContact: true,
    });
    expect(await readingOf({ html: `${field}${GO_ON}` })).toMatchObject({ hasLoneContact: true });
  });

  it.each([
    ['<input type="email" aria-label="Email"><textarea aria-label="Notes"></textarea>'],
    ['<input aria-label="Title">'],
    [''],
  ])('is not %s', async (field) => {
    expect(await readingOf({ html: `<form>${field}${GO_ON}</form>` })).toMatchObject({
      hasLoneContact: false,
    });
  });
});

describe('a page read again right before the press', () => {
  beforeEach(() => {
    document.body.innerHTML = `<p id="a">Step 2 of 5</p><p id="b">Total 40 EUR</p>${GO_ON}`;
    byId({ id: 'go' }).addEventListener('click', () => pressed.push('go'));
    let owner = Object.getPrototypeOf(document);
    while (!Object.hasOwn(owner, 'elementFromPoint')) {
      owner = Object.getPrototypeOf(owner);
    }
    vi.spyOn(owner, 'elementFromPoint').mockImplementation(() => byId({ id: 'go' }));
  });

  it('presses when nothing of it changed', async () => {
    expect(await press({})).toMatchObject({ ok: true });
    expect(pressed).toEqual(['go']);
  });

  it.each([
    ['another amount', () => byId({ id: 'b' }).replaceChildren('Total 4000 EUR')],
    ['a new sign of money', () => byId({ id: 'a' }).replaceChildren('Your subscription')],
    ['a new sign of access', () => byId({ id: 'a' }).replaceChildren('Your account')],
    ['a word of the closed list', () => byId({ id: 'a' }).replaceChildren('Delete Harborline')],
    ['another language', () => byId({ id: 'a' }).setAttribute('lang', 'ja')],
  ])('presses nothing after %s', async (_, between) => {
    expect(await press({ between })).toEqual({ error: 'changed' });
    expect(await press({ op: 'enter', between: () => byId({ id: 'b' }).append(' 1 EUR') })).toEqual(
      { error: 'changed' },
    );
    expect(pressed).toEqual([]);
  });

  it('presses nothing when an amount the dialog shows in a field changed', async () => {
    document.body.innerHTML = `<div role="dialog"><p>Send it?</p><output id="sum">40 EUR</output>${GO_ON}</div>`;
    byId({ id: 'go' }).addEventListener('click', () => pressed.push('go'));
    const ref = await refOfGoOn();
    const { bound = '' } = await run({ op: 'facts', ref, isPageRead: true });
    byId({ id: 'sum' }).replaceChildren('4000 EUR');

    expect(await run({ op: 'click', ref, expect: bound })).toEqual({ error: 'changed' });
    expect(pressed).toEqual([]);
  });

  it('presses nothing when its own mousedown changed the amount', async () => {
    byId({ id: 'go' }).addEventListener('mousedown', () =>
      byId({ id: 'b' }).replaceChildren('Total 4000 EUR'),
    );
    expect(await press({})).toEqual({ error: 'changed' });
    expect(pressed).toEqual([]);
  });

  it('goes on when only plain words or a clock beside the amount changed', async () => {
    byId({ id: 'b' }).replaceChildren('Total 40 EUR, held for 9 seconds');
    const between = () => {
      byId({ id: 'a' }).replaceChildren('Step 2 of 5, saved');
      byId({ id: 'b' }).replaceChildren('Total 40 EUR, held for 8 seconds');
    };
    expect(await press({ between })).toMatchObject({ ok: true });
    expect(pressed).toEqual(['go']);
  });
});

describe('what a dialog says of money and access', () => {
  const dialogOf = ({ html }: HtmlParams): string =>
    `<p>Total 99 EUR</p><div role="dialog">${html}${GO_ON}</div>`;

  it.each([
    ['Your card will be charged 240 EUR.'],
    ['Total 240 EUR. Visa ending 4242'],
    ['Transfer 240 EUR to Dana?'],
    ['Refund 240 EUR to Dana?'],
    ['Cancel the subscription?'],
    ['Ihre Karte wird mit 240 EUR belastet.'],
  ])('hears the money of "%s"', async (text) => {
    expect(await readingOf({ html: dialogOf({ html: `<p>${text}</p>` }) })).toMatchObject({
      dialogMoney: text,
    });
  });

  it('hears the access, the name and the description of a dialog', async () => {
    const text = 'Northwind wants access to your account';
    expect(await readingOf({ html: dialogOf({ html: `<p>${text}</p>` }) })).toMatchObject({
      dialogAccess: text,
    });
    const named = `<p id="why">Total 240 EUR</p><div role="dialog" aria-label="${text}" aria-describedby="why">${GO_ON}</div>`;
    expect(await readingOf({ html: named })).toMatchObject({
      dialogAccess: text,
      dialogMoney: 'Total 240 EUR',
    });
  });

  it('hears nothing of the page around it, nor of a page with no dialog', async () => {
    const none = { dialogMoney: '', dialogAccess: '' };
    const plain = dialogOf({ html: '<p>Import finished</p>' });
    expect(await readingOf({ html: plain })).toMatchObject({ ...none, money: 'Total 99 EUR' });
    expect(await readingOf({ html: `<p>Total 99 EUR</p>${GO_ON}` })).toMatchObject(none);
  });
});
