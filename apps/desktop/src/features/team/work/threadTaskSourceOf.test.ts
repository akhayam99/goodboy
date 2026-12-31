// @vitest-environment node
import { nextWorkspaceId } from '@goodboy/types/testing';
import { describe, expect, it } from 'vitest';
import type { TeamChannelKind } from '../rows/teamSnapshot';
import { ADA, said, tsAt } from '../rows/testing/teamFixtures';
import { taskTitleOf } from '../../tracker-create/taskTitleOf';
import { threadMessageOf } from './testing/threadMessageOf';
import { THREAD_WORDS } from './testing/THREAD_WORDS';
import { threadTaskSourceOf } from './threadTaskSourceOf';

type SourceParams = {
  readonly text?: string;
  readonly kind?: TeamChannelKind | null;
};

const KEY = ['glpat', '_abcdefghijklmnop_-ab'].join('-');

const sourceOf = ({ text = 'refunds are off', kind = 'public' }: SourceParams) =>
  threadTaskSourceOf({
    workspaceId: nextWorkspaceId(),
    thread: { channelId: 'C1', threadTs: tsAt({ at: 0 }) },
    messages: [threadMessageOf({ message: said({ at: 0, by: ADA, text }) })],
    words: {
      ...THREAD_WORDS,
      channelWith: new Map(kind === null ? [] : [['C1', { kind, userIds: [] }]]),
    },
    permalink: 'https://harborline.slack.com/archives/C1/p1',
  });

describe('threadTaskSourceOf', () => {
  it('covers a key in the title before the marks of Slack are taken out', () => {
    const { title } = sourceOf({ text: `the deploy key ${KEY} leaked` });

    expect(taskTitleOf({ text: title })).toBe('the deploy key [secret] leaked');
  });

  it('names the place of its link as a person reads it', () => {
    expect(sourceOf({}).linkName).toBe('the thread in #payments-api');
    expect(sourceOf({ kind: 'direct' }).linkName).toBe('the thread with Someone');
  });

  it.each([
    ['public', true],
    ['private', false],
    ['direct', false],
    ['group', false],
    [null, false],
  ] as const)('counts a channel that is %s as public: %s', (kind, isPublic) => {
    expect(sourceOf({ kind }).isPublic).toBe(isPublic);
  });
});
