// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { runActScript as run } from '../../__tests__/helpers/runActScript';

const SIZE = 200_000;

const FILES = JSON.stringify([{ name: 'shot.png', type: 'image/png', size: 4, modified: 1_000 }]);

const attachShot = async (): Promise<void> => {
  const { controls = [] } = await run({ op: 'controls' });
  const ref = String(controls.find(({ name }) => name === 'Pictures')?.ref ?? '');
  const { bound = '' } = await run({ op: 'facts', ref, expect: 'attach', to: '' });
  const { goal = '' } = await run({ op: 'fits', ref, expect: bound, text: FILES, to: '' });
  await run({ op: 'stage', to: 'k1', option: '0', text: btoa('shot') });
  await run({ op: 'attach', ref, expect: bound, text: FILES, option: goal, to: 'k1' });
};

beforeEach(() => {
  document.body.innerHTML =
    '<form><textarea aria-label="Note"></textarea><input type="file" aria-label="Pictures"></form>';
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

it.each(['](', '<img ', '<img src', 'shot.png '])(
  'looks at a page full of %s without holding it up',
  async (unit) => {
    await attachShot();
    const note = document.querySelector('textarea');
    note?.append(unit.repeat(Math.ceil(SIZE / unit.length)));
    const startedAt = performance.now();

    const { landed } = await run({ op: 'landed' });

    expect(landed).toMatchObject({ isTouched: true });
    expect(performance.now() - startedAt).toBeLessThan(1_500);
  },
);

it.each(['1', '\u20ac', '1 EUR ', '$1', '.', 'total ', 'order by ', 'a,', '9 s '])(
  'reads a page full of %s without holding it up',
  async (unit) => {
    document.body.innerHTML = `<div>${unit.repeat(Math.ceil(SIZE / unit.length))}</div><button>Continue</button>`;
    const { controls = [] } = await run({ op: 'controls' });
    const ref = String(controls.find(({ name }) => name === 'Continue')?.ref ?? '');
    const startedAt = performance.now();

    const { control } = await run({ op: 'facts', ref, isPageRead: true });

    expect(control?.reading).not.toBeNull();
    expect(performance.now() - startedAt).toBeLessThan(1_500);
  },
);
