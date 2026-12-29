import { describe, expect, it } from 'vitest';
import { mailPasswordShapeOf } from './mailPasswordShapeOf';

describe('the shape of an app password', () => {
  it('takes the spaces away and knows a whole one', () => {
    expect(mailPasswordShapeOf({ mailbox: 'gmail', typed: ' abcd efgh\u00a0ijkl mnop\n' })).toEqual(
      {
        password: 'abcdefghijklmnop',
        isWhole: true,
        hint: '16 of 16 letters',
      },
    );
  });

  it('counts while it is typed', () => {
    expect(mailPasswordShapeOf({ mailbox: 'gmail', typed: 'abcd efghi' })).toMatchObject({
      isWhole: false,
      hint: '9 of 16 letters',
    });
  });

  it('says what an app password looks like when this is something else', () => {
    for (const typed of ['summer-2026', 'abcdefghijklmnopq']) {
      expect(mailPasswordShapeOf({ mailbox: 'gmail', typed })).toMatchObject({
        isWhole: false,
        hint: 'An app password has 16 letters.',
      });
    }
  });

  it('keeps the dashes of Apple and does not count them', () => {
    expect(mailPasswordShapeOf({ mailbox: 'icloud', typed: 'abcd-efgh-ijkl-mnop' })).toEqual({
      password: 'abcd-efgh-ijkl-mnop',
      isWhole: true,
      hint: '16 of 16 letters',
    });
  });

  it('takes digits for Fastmail, and any password as it is for another server', () => {
    expect(mailPasswordShapeOf({ mailbox: 'fastmail', typed: '2b3c 4d5e 6f7g 8h9j' }).isWhole).toBe(
      true,
    );
    expect(mailPasswordShapeOf({ mailbox: 'other', typed: 'two words' })).toEqual({
      password: 'two words',
      isWhole: false,
      hint: null,
    });
  });
});
