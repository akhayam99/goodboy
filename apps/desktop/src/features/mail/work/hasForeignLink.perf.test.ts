import { expect, it } from 'vitest';
import { hasForeignLink } from './hasForeignLink';

const SIZE = 200_000;

it.each(['a.', 'x.y:1 ', 'loader.py ', 'x.y/', 'a.b?', 'www.', 'a/ab.cd/'])(
  'finishes on a long text of %s in an account about code',
  (unit) => {
    const text = unit.repeat(Math.ceil(SIZE / unit.length));
    const startedAt = performance.now();

    hasForeignLink({ text, allowed: '', isAboutCode: true });

    expect(performance.now() - startedAt).toBeLessThan(2000);
  },
);
