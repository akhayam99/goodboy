// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSlackRefusal } from './isSlackRefusal';
import { slackRefusalOf } from './slackRefusalOf';

const RUST = resolve(__dirname, '../../../../src-tauri/src');
const QUOTED = /"([a-z][a-z_]+)"/g;

const between = (file: string, start: string, end: string): ReadonlyArray<string> => {
  const text = readFileSync(resolve(RUST, file), 'utf8');
  const part = text.split(start)[1]?.split(end)[0] ?? '';
  return [...part.matchAll(QUOTED)].map(([, word = '']) => word);
};

const REFUSALS = between('slack/write_outcome.rs', 'const REFUSALS', '];');
const DECODED = between('slack.rs', '    match token {', '        _ => Err');

afterEach(() => vi.unstubAllGlobals());

const OUR_OWN_CALL: ReadonlySet<string> = new Set([
  'as_user_not_supported',
  'attachment_payload_limit_exceeded',
  'bad_timestamp',
  'deprecated_endpoint',
  'duplicate_channel_not_found',
  'duplicate_message_not_found',
  'invalid_arg_name',
  'invalid_arguments',
  'invalid_array_arg',
  'invalid_blocks',
  'invalid_blocks_format',
  'invalid_charset',
  'invalid_form_data',
  'invalid_metadata_format',
  'invalid_metadata_schema',
  'invalid_post_type',
  'markdown_text_conflict',
  'metadata_must_be_sent_from_app',
  'metadata_too_large',
  'method_deprecated',
  'missing_argument',
  'missing_post_type',
  'no_item_specified',
  'send_on_behalf_not_allowed',
  'too_many_attachments',
]);

const refusal = (kind: string, message: string, act: 'reply' | 'react' = 'reply') =>
  slackRefusalOf({ error: { kind, message }, act });
const ofWord = (word: string, act: 'reply' | 'react' = 'reply') =>
  refusal('api', `slack refused the call: ${word}`, act);

describe('what a no of Slack says', () => {
  it('finds the words the Rust side knows', () => {
    expect(REFUSALS.length).toBeGreaterThan(55);
    expect(DECODED).toContain('token_revoked');
  });

  it.each([...REFUSALS, ...DECODED, 'missing_scope'])('has a sentence for %s', (word) => {
    for (const act of ['reply', 'react'] as const) {
      const { text } = ofWord(word, act);
      if (OUR_OWN_CALL.has(word)) {
        expect(text).toBe(`Slack refused this: ${word}`);
        continue;
      }
      expect(text).not.toContain('_');
      expect(text).not.toMatch(/^Slack refused this/);
    }
  });

  it.each([
    ['missing_scope', "This key can't send messages", 'let-it-reply', false],
    ['no_permission', "Slack doesn't let you write here.", 'open-in-slack', false],
    ['invalid_auth', "Slack doesn't accept this key or this network", 'connect-again', false],
    ['token_revoked', "Slack doesn't accept this key anymore", 'connect-again', false],
    ['not_allowed_token_type', "Slack doesn't accept this key anymore", 'connect-again', false],
    ['not_in_channel', 'Join this channel in Slack first.', 'open-in-slack', false],
    ['is_archived', 'This channel is archived.', null, false],
    ['ekm_access_denied', 'Your Slack admin has to allow this.', null, false],
    ['msg_too_long', 'This reply is too long for Slack.', null, false],
    ['message_limit_exceeded', 'Your workspace sent too many messages. Wait a moment.', null, true],
  ])('answers %s', (word, text, fix, canSendAgain) => {
    expect(ofWord(word)).toEqual({ text, fix, canSendAgain });
  });

  it.each([
    ['restricted_action_thread_locked', 'This thread is locked.'],
    ['restricted_action_read_only_channel', 'Only some people can write in this channel.'],
    ['restricted_action', "Your workspace doesn't let you write here."],
  ])('tells %s from the words inside it', (word, text) => {
    expect(ofWord(word).text).toBe(text);
  });

  it('names the reaction when a reaction was refused', () => {
    expect(ofWord('missing_scope: reactions:write', 'react')).toEqual({
      text: "This key can't add reactions",
      fix: 'let-it-react',
      canSendAgain: false,
    });
  });

  it('says what is missing when Slack asks for a right to read', () => {
    expect(refusal('scope', 'the key has no such right: missing_scope: channels:history')).toEqual({
      text: "This key can't read this conversation",
      fix: 'connect-again',
      canSendAgain: false,
    });
  });

  it.each(['credential', 'secret'])('never calls %s a no of Slack', (kind) => {
    expect(refusal(kind, 'the keychain is locked, invalid_auth')).toEqual({
      text: "Your key couldn't be read on this Mac.",
      fix: null,
      canSendAgain: true,
    });
  });

  it('says PC on Windows when the key could not be read', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' });

    expect(refusal('secret', 'locked').text).toBe("Your key couldn't be read on this PC.");
  });

  it('never sends a person to a new key when the channel is what stops them', () => {
    expect(ofWord('no_permission', 'react')).toEqual({
      text: "Slack doesn't let you react here.",
      fix: 'open-in-slack',
      canSendAgain: false,
    });
  });

  it('does not blame the key, or Slack, for an answer of somebody else', () => {
    const { text, fix } = refusal('blocked', '403: <html>access_denied</html>');
    expect(text).toBe("Slack didn't answer this itself.");
    expect(fix).toBeNull();
    expect(isSlackRefusal({ error: { kind: 'blocked', message: '403' } })).toBe(false);
  });

  it('shows a word nobody knows, and never blames the key for it', () => {
    expect(ofWord('a_new_word_of_slack')).toEqual({
      text: 'Slack refused this: a_new_word_of_slack',
      fix: null,
      canSendAgain: false,
    });
  });

  it.each(['no_token', 'auth'])('asks to connect again for %s', (kind) => {
    expect(refusal(kind, 'no slack token stored').fix).toBe('connect-again');
  });

  it('says that a write nobody confirmed may be there', () => {
    expect(refusal('unconfirmed', 'internal_error').text).toContain('It may have been sent.');
  });
});
