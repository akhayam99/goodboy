import { expect, it } from 'vitest';
import { withoutOutsidePaths } from './withoutOutsidePaths';

const SIZE = 200_000;
const ADA = ['', 'Users', 'ada'].join('/');

it.each([
  `${ADA}/A `,
  `${ADA}/A${' A/a.b'.repeat(8)} `,
  `${ADA}/`,
  `${ADA}/A ${'a/'.repeat(200)} `,
  '../',
])('finishes on a long text of %s', (unit) => {
  const text = unit.repeat(Math.ceil(SIZE / unit.length));
  const startedAt = performance.now();

  withoutOutsidePaths({ text });

  expect(performance.now() - startedAt).toBeLessThan(2000);
});
