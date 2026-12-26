// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { SessionStageInfo } from '@goodboy/types';
import { cardRequestsOf } from './cardRequestsOf';

type SessionRequestMark = NonNullable<SessionStageInfo['requests']>[number];

type MarkParams = Pick<SessionRequestMark, 'number'> & Partial<SessionRequestMark>;

const markOf = ({ number, ...rest }: MarkParams): SessionRequestMark => ({
  key: `request-${number}`,
  number,
  state: 'open',
  ...rest,
});

const NONE = { state: 'none' } as const;

describe('cardRequestsOf', () => {
  it('says nothing without a pull request', () => {
    expect(cardRequestsOf({ info: {}, request: NONE, host: 'github' })).toBeNull();
  });

  it.each([
    ['github', '#57', 'Open pull request 57 open'],
    ['gitlab', '!57', 'Open merge request 57 open'],
    ['bitbucket', '#57', 'Open pull request 57 open'],
  ] as const)('writes a %s number the way its host does', (host, numbers, label) => {
    expect(
      cardRequestsOf({
        info: { requests: [markOf({ number: 57, host })] },
        request: NONE,
        host: 'github',
      }),
    ).toEqual({ numbers, label });
  });

  it('writes every number in full up to three, then how many more', () => {
    const numbers = [318, 57, 90, 91, 92];
    const { numbers: words, label } = cardRequestsOf({
      info: { requests: numbers.map((number) => markOf({ number })) },
      request: NONE,
      host: 'github',
    }) ?? { numbers: '', label: '' };

    expect(words).toBe('#318 · #57 · #90 · +2');
    expect(label).toBe('Open pull requests 318 open, 57 open, 90 open, 91 open, 92 open');
  });

  it('falls back to the request of the session on its own host', () => {
    expect(
      cardRequestsOf({ info: {}, request: { state: 'merged', number: 12 }, host: 'gitlab' }),
    ).toEqual({ numbers: '!12', label: 'Open merge request 12 merged' });
  });
});
