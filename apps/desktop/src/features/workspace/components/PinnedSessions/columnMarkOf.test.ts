// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { PullRequestStateKind, SessionStageInfo } from '@goodboy/types';
import { columnMarkOf } from './columnMarkOf';

type InfoParams = Pick<SessionStageInfo, 'stage'> & Partial<SessionStageInfo>;

const infoOf = (info: InfoParams): SessionStageInfo => ({
  reason: '',
  addsFact: true,
  attention: null,
  prState: null,
  ...info,
});

const EMPTY = { kind: 'empty' } as const;

describe('columnMarkOf', () => {
  it.each([
    ['draft', 'draft'],
    ['open', 'success'],
    ['approved', 'success'],
    ['queued', 'warning'],
  ] as const satisfies ReadonlyArray<readonly [PullRequestStateKind, string]>)(
    'marks a quiet session whose pull request is %s in the colour of that state',
    (prState, tone) => {
      expect(
        columnMarkOf({ id: 's', info: infoOf({ stage: 'review', prState }), mark: EMPTY }),
      ).toEqual({ kind: 'dot', tone });
    },
  );

  it('keeps an unread reply over the pull request, and says nothing for an open session', () => {
    const unread = { kind: 'dot', tone: 'unread' } as const;
    const info = infoOf({ stage: 'review', prState: 'open' });

    expect(columnMarkOf({ id: 's', info, mark: unread })).toBe(unread);
    expect(columnMarkOf({ id: 's', info: infoOf({ stage: 'building' }), mark: EMPTY })).toBe(EMPTY);
  });

  it('puts running before the pull request', () => {
    const info = infoOf({ stage: 'running', prState: 'open' });

    expect(columnMarkOf({ id: 's', info, mark: EMPTY })).toEqual({ kind: 'dot', tone: 'info' });
  });
});
