// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { loadSlackEmoji } from './loadSlackEmoji';
import { slackEmojiOf, type SlackEmojiTable } from './slackEmojiOf';

let emoji: SlackEmojiTable = new Map();

beforeAll(async () => {
  emoji = await loadSlackEmoji();
});

describe('slackEmojiOf', () => {
  it.each([
    ['tada', '🎉'],
    ['+1', '👍'],
    ['thumbsup', '👍'],
    ['white_check_mark', '✅'],
    ['heart', '❤️'],
    ['eyes', '👀'],
    ['flag-it', '🇮🇹'],
    ['female-technologist', '👩‍💻'],
  ])('knows :%s:', (name, expected) => {
    expect(slackEmojiOf({ name, emoji })).toBe(expected);
  });

  it.each([
    ['wave::skin-tone-2', '👋🏻'],
    ['+1::skin-tone-6', '👍🏿'],
    ['point_up::skin-tone-4', '☝🏽'],
    ['female-technologist::skin-tone-3', '👩🏼‍💻'],
  ])('gives %s its skin', (name, expected) => {
    expect(slackEmojiOf({ name, emoji })).toBe(expected);
  });

  it.each([
    ['tada::skin-tone-3', '🎉'],
    ['man-boy::skin-tone-3', '👨‍👦'],
    ['wave::skin-tone-9', '👋'],
  ])('draws %s without a skin it cannot take', (name, expected) => {
    expect(slackEmojiOf({ name, emoji })).toBe(expected);
  });

  it.each(['harborline-logo', 'constructor', '__proto__', '', '30'])(
    'has nothing for "%s"',
    (name) => {
      expect(slackEmojiOf({ name, emoji })).toBeNull();
    },
  );

  it('answers with one table however often it is asked', async () => {
    expect(await loadSlackEmoji()).toBe(emoji);
  });
});
