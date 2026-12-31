import { describe, expect, it } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { importStore } from '../../../store/storyHarness';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import { slackFeedStateOf } from '../../team/look/testing/slackFeedStateOf';
import { channelOf } from '../../team/rows/testing/teamFixtures';
import type { TeamChannel } from '../../team/rows/teamSnapshot';
import { LIST_ASK } from './listAsk';
import { LIST_LOOK } from './listLook';

const { getState, setState } = await importStore();
const THREAD = `thread:${nextWorkspaceId()}|C1|1.1`;
const MAIL = `mail:${nextWorkspaceId()}|abc`;

const reasonOf = (about: string | undefined, said: string, command = LIST_LOOK) =>
  command.pre({ args: about === undefined ? {} : { about }, state: getState(), said })?.reason ??
  null;

describe('what is open and what the person names', () => {
  it('runs on the thread, with no kind said or with the right one', () => {
    expect(reasonOf(THREAD, 'look into this')).toBeNull();
    expect(reasonOf(THREAD, 'indaga su questo thread')).toBeNull();
    expect(reasonOf(MAIL, 'ask about this mail', LIST_ASK)).toBeNull();
  });

  it('says in one true sentence why it does not', () => {
    expect(reasonOf(undefined, 'look into this')).toBe(
      'No Slack thread is open, so nothing was started.',
    );
    expect(reasonOf(MAIL, 'look into this')).toBe(
      'Only a Slack thread can be looked into. Open one first.',
    );
    expect(reasonOf(MAIL, 'look into this thread')).toBe(
      'A mail is open, not a Slack thread, so nothing was started.',
    );
    expect(reasonOf(MAIL, 'chiedi su questo thread', LIST_ASK)).toBe(
      'A mail is open, not a Slack thread, so nothing was asked.',
    );
  });
});

describe('the thing a look is told to look into', () => {
  const OTHER = 'A Slack thread is open, not a mail, so nothing was started.';

  it.each([
    ["dai un'occhiata a questa mail"],
    ['guarda, indaga su questa mail'],
    ['can you check and look into this mail'],
    ['look into the bug in this mail'],
    ['find the cause of the bug in this mail'],
    ['look into that mail'],
    ['indaga su quella mail'],
    ["indaga sul bug di quest'email"],
    ["dai un'occhiata a quell’email"],
    ['investiga ese correo'],
    ['check this mail and compare it with this thread'],
  ])('is heard anywhere in "%s"', (said) => {
    expect(reasonOf(THREAD, said)).toBe(OTHER);
  });

  it.each([
    ['look into the bug in this thread'],
    ['look into this mailbox bug'],
    ['look into why the mail is late'],
    ['reply to this mail and look into this thread'],
  ])('is the open thread in "%s"', (said) => {
    expect(reasonOf(THREAD, said)).toBeNull();
  });

  it('is no word of a question', () => {
    const said = 'ask about this bug, is it the one of this mail';
    expect(reasonOf(THREAD, said, LIST_ASK)).toBeNull();
  });
});

describe('the name of the thread on the card', () => {
  it.each<[TeamChannel['kind'], string]>([
    ['public', 'Look into this thread in #bugs'],
    ['private', 'Look into this thread in a private channel'],
    ['direct', 'Look into this direct message'],
    ['group', 'Look into this direct message'],
  ])('tells a %s place, and no name of a closed one', (kind, told) => {
    const workspaceId = nextWorkspaceId();
    setState(slackFeedStateOf({ workspaceId, channels: [channelOf({ kind, name: 'bugs' })] }));
    const about = `thread:${teamThreadKeyOf({ workspaceId, channelId: 'C1', threadTs: '1.1' })}`;

    expect(LIST_LOOK.describe({ args: { about }, state: getState() })).toBe(told);
  });
});
