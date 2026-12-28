// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { pullReasonOf } from './pullReasonOf';

describe('pullReasonOf', () => {
  it.each([
    "fatal: Authentication failed for 'https://github.com/acme/ledger-core.git/'",
    "fatal: could not read Username for 'https://github.com': terminal prompts disabled",
    'git@github.com: Permission denied (publickey).\nfatal: Could not read from remote repository.',
    "fatal: unable to access 'https://gitlab.com/acme/x.git/': The requested URL returned error: 403",
  ])('asks for a sign in: %s', (reason) => {
    expect(pullReasonOf({ reason })).toEqual({
      text: "Git couldn't sign in to origin. Check your account or SSH key, then pull again.",
      gitWords: null,
      isPassing: true,
      isUnreached: true,
    });
  });

  it('says origin is out of reach without a network', () => {
    const reason =
      "fatal: unable to access 'https://github.com/acme/x.git/': Could not resolve host: github.com";
    expect(pullReasonOf({ reason }).text).toBe(
      "Couldn't reach origin. Check your connection, then pull again.",
    );
  });

  it('says git is busy when its lock is held', () => {
    const reason = "fatal: Unable to create '/work/x/.git/index.lock': File exists.";
    expect(pullReasonOf({ reason })).toMatchObject({ isPassing: true, isUnreached: false });
  });

  it('says origin is out of reach when the network is down', () => {
    const reason = 'git failed: ssh: connect to host github.com port 22: Network is unreachable';
    expect(pullReasonOf({ reason }).isUnreached).toBe(true);
  });

  it.each(['src/totals.ts', 'network/client.ts'])('names the file in the way: %s', (file) => {
    const reason = `The new commits also change ${file}. Commit or move your copy, then pull again.`;
    expect(pullReasonOf({ reason })).toEqual({
      text: reason,
      gitWords: null,
      isPassing: false,
      isUnreached: false,
    });
  });

  it('says it plainly when git speaks another language, and keeps the words of git', () => {
    const words =
      "fatal: impossibile bloccare il riferimento 'refs/heads/main': riferimento non trovato";
    expect(pullReasonOf({ reason: `git failed: ${words}` })).toEqual({
      text: 'Git stopped this pull. Check the folder in the terminal, then pull again.',
      gitWords: words,
      isPassing: false,
      isUnreached: false,
    });
  });

  it.each([
    'git failed: finish the rebase in progress first',
    'git failed: there is no local branch main to update',
    'git failed: ',
  ])('leaves its own words in the open: %s', (reason) => {
    expect(pullReasonOf({ reason })).toMatchObject({ text: reason, gitWords: null });
  });
});
