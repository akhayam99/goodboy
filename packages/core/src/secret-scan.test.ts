import { describe, expect, it } from 'vitest';
import { findSecretMatches, scanTextForSecrets } from './secret-scan';

describe('findSecretMatches', () => {
  it('finds a github personal access token', () => {
    const value = `ghp_${'a'.repeat(36)}`;
    expect(findSecretMatches({ text: `token: ${value}` })).toEqual([
      { kind: 'github-token', value },
    ]);
  });

  it('finds a github fine-grained token', () => {
    const value = `github_pat_${'a'.repeat(30)}`;
    expect(findSecretMatches({ text: value })[0]?.kind).toBe('github-fine-grained-token');
  });

  it.each(['gho', 'ghu', 'ghs', 'ghr'])('finds the %s_ token of github', (prefix) => {
    const value = `${prefix}_${'a1B2'.repeat(9)}`;
    expect(findSecretMatches({ text: `use ${value}, thanks` })).toEqual([
      { kind: 'github-token', value },
    ]);
  });

  it('finds the long installation token of github whole', () => {
    const value = `ghs_123456_eyJ${'hbGc1'.repeat(6)}.eyJ${'pc3M2'.repeat(6)}.${'s-_9X'.repeat(9)}`;
    expect(findSecretMatches({ text: `use ${value}, thanks` })).toEqual([
      { kind: 'github-token', value },
    ]);
  });

  it.each(['proj', 'svcacct', 'admin'])('finds an sk-%s- key of openai whole', (kind) => {
    const value = `sk-${kind}-${'aB3_x-9Z'.repeat(8)}`;
    expect(findSecretMatches({ text: `use ${value}, thanks` })).toEqual([
      { kind: 'openai-key', value },
    ]);
  });

  it.each([
    ['a refresh token', `xoxe-1-${'a1B2'.repeat(5)}`],
    ['an app-level token', `xapp-1-${'A1'.repeat(5)}-${'12'.repeat(5)}-${'a1b2'.repeat(4)}`],
    ['a browser session', `xoxc-${'12'.repeat(5)}-${'a1b2'.repeat(8)}`],
    ['the cookie of a browser session', `xoxd-${'aB3%2F'.repeat(8)}`],
    ['a workflow token', `xwfp-1-${'a1B2'.repeat(5)}`],
  ])('finds %s of slack', (_, value) => {
    expect(findSecretMatches({ text: `use ${value}, thanks` })).toEqual([
      { kind: 'generic-secret', value },
    ]);
  });

  it('finds a key of anthropic whole', () => {
    const value = `sk-ant-api03-${'aB3_x-9Z'.repeat(8)}`;
    expect(findSecretMatches({ text: `use ${value}, thanks` })).toEqual([
      { kind: 'generic-secret', value },
    ]);
  });

  it.each([
    `sk-ant-api03-${'a1B2'.repeat(9)}`,
    `ghp_${'a1B2'.repeat(9)}`,
    `gho_${'a1B2'.repeat(9)}`,
    `sk-proj-${'aB3x9Z'.repeat(8)}`,
    'xoxb-1234567890-abcdefghij',
    `xoxe-1-${'a1B2'.repeat(5)}`,
    `xapp-1-${'A1'.repeat(5)}-${'12'.repeat(5)}-${'a1b2'.repeat(4)}`,
    `glpat-${'a1B2'.repeat(6)}`,
    `lin_api_${'a1B2'.repeat(8)}`,
    `AKIA${'A1'.repeat(8)}`,
    `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.${'a1B2'.repeat(6)}`,
  ])('leaves nothing of %s when slack writes it in italics', (value) => {
    const [found] = findSecretMatches({ text: `use _${value}_ here` });
    expect(`_${value}_`.replace(found?.value ?? '', '')).toMatch(/^__?$/);
  });

  it.each([
    'sk-proj-harborline-migration-notes-for-2027',
    'The desk-project-board-of-harborline-2027 is open',
    'xapp-release-notes-harborline and xoxe-notes-for-harborline',
    'xoxc-notes-for-harborline, xoxd-notes-for-harborline and xwfp-notes-for-harborline',
    'ghs_and_ghr_are_prefixes_of_github and gho_harborline',
    'task-admin-Harborline-2027-settlement-Report',
    'task-ant-colony-of-harborline-2027 and sk-ant-notes',
  ])('keeps the plain words of %s', (text) => {
    expect(findSecretMatches({ text })).toEqual([]);
  });

  it('finds an openai-shaped key but not a bare sk- in a sentence', () => {
    expect(findSecretMatches({ text: 'sk-fi is a typo for ski' })).toEqual([]);
    const value = `sk-${'a'.repeat(30)}`;
    expect(findSecretMatches({ text: value })[0]?.kind).toBe('openai-key');
  });

  it('finds slack bot and user tokens', () => {
    const bot = 'xoxb-1234567890-abcdefghij';
    const user = 'xoxp-1234567890-abcdefghij';
    expect(findSecretMatches({ text: bot })[0]?.kind).toBe('slack-bot-token');
    expect(findSecretMatches({ text: user })[0]?.kind).toBe('slack-user-token');
  });

  it('finds linear and gitlab tokens', () => {
    const linear = `lin_api_${'a'.repeat(30)}`;
    const gitlab = `glpat-${'a'.repeat(24)}`;
    expect(findSecretMatches({ text: linear })[0]?.kind).toBe('linear-api-key');
    expect(findSecretMatches({ text: gitlab })[0]?.kind).toBe('gitlab-token');
  });

  it('finds an aws access key id', () => {
    const value = `AKIA${'A'.repeat(16)}`;
    expect(findSecretMatches({ text: value })[0]?.kind).toBe('aws-access-key');
  });

  it('finds a pem private key header', () => {
    const text = '-----BEGIN RSA PRIVATE KEY-----\nMIIB...\n-----END RSA PRIVATE KEY-----';
    expect(findSecretMatches({ text })[0]?.kind).toBe('private-key');
  });

  it('finds a jwt', () => {
    const jwt = `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.${'a'.repeat(20)}`;
    expect(findSecretMatches({ text: jwt })[0]?.kind).toBe('jwt');
  });

  it('finds a jwt after a long run of token heads that never end', () => {
    const jwt = `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.${'a'.repeat(20)}`;
    expect(findSecretMatches({ text: `${'eyJaaaaa-'.repeat(2_000)} ${jwt}` })).toEqual([
      { kind: 'jwt', value: jwt },
    ]);
  });

  it('finds a jwt whose header carries a chain of certificates', () => {
    const jwt = `eyJ${'a'.repeat(20_000)}.eyJzdWIiOiIxMjM0NTY3ODkwIn0.${'a'.repeat(20)}`;
    expect(findSecretMatches({ text: jwt })).toEqual([{ kind: 'jwt', value: jwt }]);
  });

  it('finds a jwt glued to a word by a dash, and one after a dotted word', () => {
    const jwt = `eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.${'a'.repeat(20)}`;
    expect(findSecretMatches({ text: `session-${jwt}` })).toEqual([{ kind: 'jwt', value: jwt }]);
    expect(findSecretMatches({ text: `harborline.${jwt}` })).toEqual([{ kind: 'jwt', value: jwt }]);
  });

  it('finds a KEY=/TOKEN=/SECRET= assignment with a long value, not a short one', () => {
    expect(findSecretMatches({ text: 'DEPLOY_TOKEN=short' })).toEqual([]);
    const value = 'a'.repeat(20);
    expect(findSecretMatches({ text: `DEPLOY_TOKEN=${value}` })).toEqual([
      { kind: 'generic-secret', value },
    ]);
  });
});

describe('scanTextForSecrets', () => {
  it('fingerprints a finding with a stable sha256 and the last four characters', async () => {
    const value = `ghp_${'a'.repeat(36)}`;
    const [first] = await scanTextForSecrets({ text: value });
    const [second] = await scanTextForSecrets({ text: value });

    expect(first?.secretKind).toBe('github-token');
    expect(first?.last4).toBe(value.slice(-4));
    expect(first?.fingerprint).toHaveLength(64);
    expect(first?.fingerprint).toBe(second?.fingerprint);
  });

  it('deduplicates the same secret appearing twice in the same text', async () => {
    const value = `ghp_${'a'.repeat(36)}`;
    const findings = await scanTextForSecrets({ text: `${value} and again ${value}` });

    expect(findings).toHaveLength(1);
  });

  it('finds nothing in plain text', async () => {
    expect(await scanTextForSecrets({ text: 'deploy the ledger service to prod' })).toEqual([]);
  });
});
