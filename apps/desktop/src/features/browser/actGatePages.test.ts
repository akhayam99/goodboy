// @vitest-environment happy-dom
import { readFileSync } from 'fs';
import { join } from 'path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runActScript as run } from '../../__tests__/helpers/runActScript';

type Pages = {
  readonly heavy: Readonly<Record<'signs' | 'words' | 'missed', ReadonlyArray<string>>>;
  readonly ordinary: Readonly<Record<'runs' | 'asks', ReadonlyArray<string>>>;
};

type HtmlParams = {
  readonly html: string;
};

const PAGES: Pages = JSON.parse(
  readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      'src-tauri',
      'src',
      'browser',
      'act',
      'tests',
      'gate_pages.json',
    ),
    'utf8',
  ),
);

const GO_ON = '<button type="button">Continue</button>';

const NONE = { money: '', access: '' };

const SIDE =
  '<a href="/b">Billing</a> <a href="/a">Your account</a> <a href="/p">Choose a plan</a> <button>Order summary</button>';

const readingOf = async ({ html }: HtmlParams): Promise<Readonly<Record<string, unknown>>> => {
  document.body.innerHTML = html;
  const { controls = [] } = await run({ op: 'controls' });
  const ref = String(controls.find(({ name }) => name === 'Continue')?.ref ?? '');
  const { control } = await run({ op: 'facts', ref, isPageRead: true });
  return Object.fromEntries(Object.entries(control?.reading ?? {}));
};

beforeEach(() => {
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

describe('the pages of both sides', () => {
  it.each(PAGES.heavy.signs)('finds a sign on "%s"', async (text) => {
    const { money, access } = await readingOf({ html: `<p>${text}</p>${GO_ON}` });
    expect(`${String(money)}${String(access)}`).not.toBe('');
  });

  it.each(PAGES.ordinary.runs)('finds no sign on "%s"', async (text) => {
    expect(await readingOf({ html: `<p>${text}</p>${GO_ON}` })).toMatchObject(NONE);
  });

  it.each(PAGES.ordinary.asks)('still takes "%s" for money', async (text) => {
    expect(await readingOf({ html: `<p>${text}</p>${GO_ON}` })).toMatchObject({ money: text });
  });
});

describe('links and buttons around the form', () => {
  it.each(['div', 'aside', 'nav', 'section'])('are no sign in a %s', async (tag) => {
    const side = `<${tag}>${SIDE}</${tag}>`;
    expect(await readingOf({ html: `${side}<p>Step 2 of 5</p>${GO_ON}` })).toMatchObject(NONE);
    expect(
      await readingOf({ html: `${side}<form><p>Step 2 of 5</p>${GO_ON}</form>` }),
    ).toMatchObject(NONE);
  });

  it('count inside the form, with an amount, and as a part of a sentence', async () => {
    const link = '<a href="/a">your account</a>';
    const inside = await readingOf({ html: `<form>${link}${GO_ON}</form>` });
    const amount = await readingOf({ html: `<div><a href="/x">Basket 40 EUR</a></div>${GO_ON}` });
    const sentence = await readingOf({
      html: `<p>Northwind will use <a href="/a" style="display:inline">your account</a></p>${GO_ON}`,
    });

    expect(inside.access).toBe('your account');
    expect(amount.money).toBe('Basket 40 EUR');
    expect(sentence.access).toBe('Northwind will use your account');
  });
});

describe('what a name and a frame add', () => {
  it('knows an amount on the page from a word about money', async () => {
    expect(await readingOf({ html: `<p>Total 240 EUR</p>${GO_ON}` })).toMatchObject({
      hasAmount: true,
      hasAmountInName: false,
    });
    expect(await readingOf({ html: `<p>Your invoice</p>${GO_ON}` })).toMatchObject({
      hasAmount: false,
    });
  });

  it('hears an amount in the name of a button and not in the one of a link', async () => {
    const named = async (html: string) => {
      document.body.innerHTML = html;
      const { controls = [] } = await run({ op: 'controls' });
      const { control } = await run({
        op: 'facts',
        ref: String(controls[0]?.ref),
        isPageRead: true,
      });
      return control?.reading;
    };
    expect(await named('<button>Go, 40 EUR</button>')).toMatchObject({ hasAmountInName: true });
    expect(await named('<a href="/shirt">Blue shirt 40 EUR</a>')).toMatchObject({
      hasAmountInName: false,
    });
  });

  it('sees a frame of another site only inside the form of the button', async () => {
    vi.spyOn(HTMLIFrameElement.prototype, 'contentDocument', 'get').mockReturnValue(null);
    const frame = '<iframe></iframe>';
    expect(await readingOf({ html: `<form><p>Title</p>${frame}${GO_ON}</form>` })).toMatchObject({
      hasOtherSite: true,
    });
    expect(await readingOf({ html: `${frame}<form><p>Title</p>${GO_ON}</form>` })).toMatchObject({
      hasOtherSite: false,
    });
  });
});

it.each(['CAD 240.00', 'TRY 1200', '240 Kč', '2400 Ft', 'SGD 12', '12 HKD', '300 lei'])(
  'knows %s as an amount',
  async (text) => {
    expect(await readingOf({ html: `<p>${text}</p>${GO_ON}` })).toMatchObject({ hasAmount: true });
  },
);

it.each(['PHP 8.3', 'CAD 3 files', 'TRY 2 times', 'My 2 cents', '240 ft of cable'])(
  'knows that %s is no amount',
  async (text) => {
    expect(await readingOf({ html: `<p>${text}</p>${GO_ON}` })).toMatchObject({ hasAmount: false });
  },
);
