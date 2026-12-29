import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { slackEmojiNamesOf } from './slackEmojiNamesOf.mjs';

const TABLE = new URL(
  '../../apps/desktop/src/features/integrations/slack/slackEmoji.generated.json',
  import.meta.url,
);

describe('slackEmojiNamesOf', () => {
  it('gives every name of an emoji its character, sorted by name', () => {
    const names = slackEmojiNamesOf({
      entries: [
        { unified: '1F44D', short_names: ['+1', 'thumbsup'] },
        { unified: '2764-FE0F', short_names: ['heart'] },
        { unified: '1F1EE-1F1F9', short_names: ['flag-it', 'it'] },
      ],
    });
    assert.deepEqual(Object.entries(names), [
      ['+1', '\u{1F44D}'],
      ['flag-it', '\u{1F1EE}\u{1F1F9}'],
      ['heart', '\u2764\uFE0F'],
      ['it', '\u{1F1EE}\u{1F1F9}'],
      ['thumbsup', '\u{1F44D}'],
    ]);
  });

  it('refuses a name used twice, a strange name and a strange code point', () => {
    const twice = [
      { unified: '1F44D', short_names: ['ok'] },
      { unified: '1F197', short_names: ['ok'] },
    ];
    assert.throws(() => slackEmojiNamesOf({ entries: twice }), /names two emoji/);
    assert.throws(
      () => slackEmojiNamesOf({ entries: [{ unified: '1F44D', short_names: ['<b>'] }] }),
      /not an emoji name/,
    );
    assert.throws(
      () => slackEmojiNamesOf({ entries: [{ unified: 'thumb', short_names: ['ok'] }] }),
      /not a list of code points/,
    );
  });

  it('left a table with no markup and no empty character in the app', () => {
    const entries = Object.entries(JSON.parse(readFileSync(TABLE, 'utf8')));
    assert.ok(entries.length > 1900);
    entries.forEach(([name, character]) => {
      assert.match(name, /^[a-z0-9_+'-]{1,80}$/);
      assert.match(character, /^[\p{Emoji}\p{Emoji_Component}\u200D\uFE0F\u20E3]{1,20}$/u);
    });
  });
});
