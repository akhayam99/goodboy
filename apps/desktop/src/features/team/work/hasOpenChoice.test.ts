// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { hasOpenChoice } from './hasOpenChoice';

describe('hasOpenChoice', () => {
  it.each([
    ['a choice', 'We ship it [Thursday or Friday].', true],
    ['half a choice', 'We ship it Thursday].', true],
    ['a choice glued to a word', 'We ship it on[Thursday]', true],
    ['a choice beside code', 'See `rows[0]`, it lands [Thursday or Friday]', true],
    ['a backtick with no end', 'See `rows [Thursday]', true],
    ['a choice written as code', 'We ship it `[Thursday or Friday]`.', true],
    ['a choice in wide brackets', '木曜日に出します［木曜日か金曜日］', true],
    ['a list written as code', 'It returns `[1, 2]` now', false],
    ['code with brackets', 'It reads `rows[0]` twice', false],
    ['a block of code', 'Like this:\n```\nconst rows = [1, 2];\n```', false],
    ['no bracket', 'We ship it Thursday.', false],
  ])('reads %s', (_, text, isOpen) => {
    expect(hasOpenChoice({ text })).toBe(isOpen);
  });
});
