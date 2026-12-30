// @vitest-environment node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONNECT_SOURCES } from '../../../connect/connectSources';
import { keyRefusalOf } from '../../../connect/keyRefusalOf';
import { buildSlackManifestUrl } from '../slackAppManifest';
import { SLACK_CHOICES, type SlackChoice } from './slackChoices';
import { slackProofOf } from './slackProofOf';
import { slackScopesOf } from './slackScopesOf';

const ALWAYS = CONNECT_SOURCES.slack.write.rights.map(({ id }) => id);
const EVERY = SLACK_CHOICES.map(({ id }) => id);
const SCOPE = /\b(?:channels|groups|im|mpim|usergroups|users|chat|reactions|search|files):[a-z.]+/g;

const manifestScopes = (chosen: ReadonlyArray<SlackChoice>): ReadonlyArray<string> => {
  const url = buildSlackManifestUrl({ userScopes: slackScopesOf({ chosen: new Set(chosen) }) });
  const manifest = JSON.parse(new URL(url ?? '').searchParams.get('manifest_json') ?? '{}');
  return manifest.oauth_config.scopes.user;
};

const sorted = (scopes: Iterable<string>): ReadonlyArray<string> => [...new Set(scopes)].sort();

describe('what the key of Slack asks for', () => {
  it('is what the choices say, in every combination', () => {
    for (let mask = 0; mask < 2 ** EVERY.length; mask += 1) {
      const chosen = EVERY.filter((_, index) => (mask & (1 << index)) !== 0);
      const said = SLACK_CHOICES.filter(({ id }) => chosen.includes(id)).flatMap(
        ({ scopes }) => scopes,
      );
      expect(sorted(manifestScopes(chosen))).toEqual(sorted([...ALWAYS, ...said]));
    }
  });

  it('is what SECURITY.md says, no more and no less', () => {
    const text = readFileSync(resolve(__dirname, '../../../../../../../SECURITY.md'), 'utf8');
    const section = text.split('### Your Slack')[1]?.split('\n### ')[0] ?? '';
    expect(sorted(section.match(SCOPE) ?? [])).toEqual(sorted(manifestScopes(EVERY)));
  });

  it('never marks, never searches and never manages a channel', () => {
    expect(
      manifestScopes(EVERY).filter((scope) => /(?:search|manage|admin|:write\.)/.test(scope)),
    ).toEqual([]);
    expect(manifestScopes(EVERY).filter((scope) => scope.endsWith(':write'))).toEqual([
      'chat:write',
      'reactions:write',
    ]);
  });
});

describe('a key with fewer permissions than asked', () => {
  const found = (scopes: ReadonlyArray<string> | null) =>
    slackProofOf({
      need: 'read',
      found: {
        connection: { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' },
        scopes,
      },
    });

  it('says what it can not read, and half a permission is none', () => {
    const { facts, isEnough } = found([...ALWAYS, 'groups:read', 'im:read', 'usergroups:read']);
    expect(isEnough).toBe(true);
    expect(facts.filter(({ isAllowed }) => !isAllowed).map(({ text }) => text)).toEqual([
      "Can't read private channels",
      "Can't read direct messages",
    ]);
  });

  it('promises no reaction to a key that can only reply', () => {
    const { facts } = found(['channels:read', 'channels:history', 'users:read', 'chat:write']);
    expect(facts.slice(-2)).toEqual([
      { isAllowed: true, text: 'Can reply as you' },
      { isAllowed: false, text: "Can't add reactions" },
    ]);
  });

  it.each([
    ['chat:write', 'react', false],
    ['chat:write', 'reply', true],
    ['reactions:write', 'react', true],
    ['reactions:write', 'reply', false],
  ] as const)('with only %s is asked for %s: enough is %s', (scope, act, isEnough) => {
    const connection = { teamId: 'T1', teamName: 'Harborline', userId: 'U1', userName: 'robin' };
    const scopes = ['channels:read', 'channels:history', 'users:read', scope];
    const proof = slackProofOf({ need: 'write', act, found: { connection, scopes } });
    expect(proof.isEnough).toBe(isEnough);
  });

  it('promises nothing when Slack does not say', () => {
    const { facts, reads } = found(null);
    expect(facts.map(({ text }) => text)).toEqual(["Slack doesn't say what this key can do"]);
    expect(reads).toBe('It reads public channels.');
  });
});

describe('the kind of a key', () => {
  it.each([
    ['xoxp-1-stand-in', null],
    ['xoxb-1-stand-in', 'This is the token of a bot'],
    ['xapp-1-stand-in', 'This is the token of an app'],
    ['xoxe.xoxp-1-stand-in', 'This key stops working after a few hours'],
    ['xoxe-1-stand-in', 'This key stops working after a few hours'],
    ['xwfp-1-stand-in', 'This is the token of a workflow'],
    ['xoxs-1-stand-in', 'Slack no longer gives this kind of token'],
  ])('%s is told apart before any call', (secret, title) => {
    const refusal = keyRefusalOf({ secret, owner: 'slack' });
    expect(refusal?.kind === 'foreign' ? refusal.shape.refusal?.title : null).toBe(title);
  });
});
