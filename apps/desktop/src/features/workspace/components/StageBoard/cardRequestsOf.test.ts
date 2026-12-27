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
  ] as const)('writes a %s number the way its host does', (host, text, label) => {
    expect(
      cardRequestsOf({
        info: { requests: [markOf({ number: 57, host })] },
        request: NONE,
        host: 'github',
      }),
    ).toEqual({
      shown: [{ key: '0-57', text, state: 'open' }],
      hiddenCount: 0,
      names: label.replace('Open ', ''),
      label,
    });
  });

  it('writes every number in full up to three with its own state, then how many more', () => {
    const requests = cardRequestsOf({
      info: {
        requests: [
          markOf({ number: 318, state: 'merged' }),
          markOf({ number: 57, state: 'draft' }),
          markOf({ number: 90 }),
          markOf({ number: 91 }),
          markOf({ number: 92 }),
        ],
      },
      request: NONE,
      host: 'github',
    });

    expect(requests?.shown.map(({ text, state }) => `${text} ${state}`)).toEqual([
      '#318 merged',
      '#57 draft',
      '#90 open',
    ]);
    expect(requests?.hiddenCount).toBe(2);
    expect(requests?.label).toBe(
      'Open pull requests 318 merged, 57 draft, 90 open, 91 open, 92 open',
    );
  });

  it('falls back to the request of the session on its own host', () => {
    expect(
      cardRequestsOf({ info: {}, request: { state: 'merged', number: 12 }, host: 'gitlab' }),
    ).toEqual({
      shown: [{ key: '0-12', text: '!12', state: 'merged' }],
      hiddenCount: 0,
      names: 'merge request 12 merged',
      label: 'Open merge request 12 merged',
    });
  });
});
