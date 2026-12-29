// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { ADA, ME, OMAR, reacted, rowOfThread, said, tsAt, wroteOf } from './testing/teamFixtures';

const HOUR = 3600;
const NAMED = `can you look <@${ME}>?`;

const ask = said({ at: 0, by: OMAR });
const mention = said({ at: 100, by: ADA, text: NAMED, thread: 0 });
const agent = said({ at: 110, by: ME, thread: 0 });

describe('an agent that writes with my key', () => {
  it.each([
    ['its answer moved what Slack calls read', { lastRead: 110 }, wroteOf({ after: 100, at: 110 })],
    ['Slack says nothing about reading', {}, wroteOf({ after: 100, at: 110 })],
    ['its answer has no known time', { lastRead: 110 }, wroteOf({ after: 100 })],
    [
      'I had read the thread before the mention',
      { lastRead: 110 },
      wroteOf({ after: 100, at: 110, read: 0 }),
    ],
  ])('leaves my row and its dot when %s', (_when, read, write) => {
    const row = rowOfThread({ said: [ask, mention, agent], ...read, writes: [write], now: HOUR });
    expect(row).toMatchObject({
      place: 'forYou',
      why: 'named',
      reasonTs: tsAt({ at: 100 }),
      isNew: true,
    });
  });

  it('goes back through two answers to what I really read', () => {
    const second = said({ at: 120, by: ME, thread: 0 });
    const writes = [
      wroteOf({ after: 100, at: 110, read: 50 }),
      wroteOf({ after: 110, at: 120, read: 110 }),
    ];
    const row = rowOfThread({
      said: [ask, mention, agent, second],
      lastRead: 120,
      writes,
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'forYou', isNew: true, readUpToTs: tsAt({ at: 50 }) });
  });

  it('believes me when I read past its answer', () => {
    const row = rowOfThread({
      said: [ask, mention, agent, said({ at: 130, by: OMAR, thread: 0 })],
      lastRead: 130,
      writes: [wroteOf({ after: 100, at: 110 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ isNew: false, readUpToTs: tsAt({ at: 130 }) });
  });

  it('gives me a reason when somebody answers it', () => {
    const row = rowOfThread({
      said: [ask, said({ at: 10, by: ME, thread: 0 }), said({ at: 20, by: ADA, thread: 0 })],
      writes: [wroteOf({ after: 0, at: 10 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'forYou', why: 'answered', person: { userId: ADA } });
  });

  it('does not hide an answer to me that I have not touched', () => {
    const row = rowOfThread({
      said: [said({ at: 0, by: ME }), said({ at: 50, by: ADA, thread: 0 }), agent],
      writes: [wroteOf({ after: 50, at: 110 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'forYou', why: 'answered', reasonTs: tsAt({ at: 50 }) });
  });

  it('counts what I write after its answer was refused as mine', () => {
    const row = rowOfThread({ said: [ask, mention, agent], writes: [], now: HOUR });
    expect(row).toMatchObject({ place: 'channel', isNew: false });
  });

  it('takes one message for one answer of unknown time, and the next is mine', () => {
    const mine = said({ at: 140, by: ME, thread: 0 });
    const row = rowOfThread({
      said: [ask, mention, agent, mine],
      writes: [wroteOf({ after: 100 })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', ownTs: tsAt({ at: 140 }) });
  });

  it('does not count its reaction as mine, under either name of the emoji', () => {
    ['+1', 'thumbsup'].forEach((emoji) => {
      const row = rowOfThread({
        said: [ask, { ...mention, reactions: [reacted({ name: '+1', by: ME })] }],
        writes: [wroteOf({ after: 100, emoji })],
        now: HOUR,
      });
      expect(row).toMatchObject({ place: 'forYou', isNew: true, ownTs: null });
    });
  });

  it('counts my own reaction beside its reaction', () => {
    const row = rowOfThread({
      said: [
        ask,
        {
          ...mention,
          reactions: [reacted({ name: 'eyes', by: ME }), reacted({ name: 'tada', by: ME })],
        },
      ],
      writes: [wroteOf({ after: 100, emoji: 'eyes' })],
      now: HOUR,
    });
    expect(row).toMatchObject({ place: 'channel', isNew: false });
  });

  it('sees through its answer in a thread whose replies were not read', () => {
    const head = said({ at: 0, by: ADA, replyCount: 1, latestReply: 110 });
    const row = rowOfThread({
      said: [head],
      writes: [wroteOf({ after: 0, at: 110 })],
      start: 0,
      now: HOUR,
    });
    expect(row).toMatchObject({ isNew: false, lastTs: tsAt({ at: 110 }) });
  });
});
