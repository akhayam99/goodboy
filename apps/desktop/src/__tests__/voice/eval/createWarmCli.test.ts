import { describe, expect, it } from 'vitest';
import { createWarmCli, type WarmChild } from './createWarmCli';
import { fakeWarmChild, type FakeShape, type FakeWarmChild } from './testing/fakeWarmChild';
import { warmHandlersOf, type WarmRound } from './warmHandlersOf';
import { warmResultOf } from './warmResultOf';
import { warmUserLineOf } from './warmUserLineOf';

type Setup = {
  readonly shape?: FakeShape;
};

const setupOf = ({ shape = 'ok' }: Setup = {}) => {
  const children: Array<FakeWarmChild> = [];
  const prompts: Array<string> = [];
  const warm = createWarmCli({
    spawnChild: ({ systemPrompt }): WarmChild => {
      const child = fakeWarmChild({ shape });
      children.push(child);
      prompts.push(systemPrompt);
      return child;
    },
  });
  return { warm, children, prompts };
};

describe('the warm stream-json lines', () => {
  it('writes a user message as one json line and reads only the result line', () => {
    const line = warmUserLineOf({ text: 'say "hi"\nthere' });

    expect(line.endsWith('\n')).toBe(true);
    expect(line.match(/\n/gu)).toHaveLength(1);
    expect(JSON.parse(line)).toEqual({
      type: 'user',
      message: { role: 'user', content: 'say "hi"\nthere' },
    });
    expect(warmResultOf({ line: '{"type":"assistant","message":{}}' })).toBeNull();
    expect(warmResultOf({ line: 'not json' })).toBeNull();
    expect(warmResultOf({ line: '{"type":"result","is_error":false,"result":"ok"}' })).toEqual({
      text: 'ok',
      isError: false,
    });
  });
});

describe('the warm client', () => {
  it('keeps one process per id and answers each ask on its own result line', async () => {
    const { warm, children, prompts } = setupOf();
    const first = warm.start({ systemPrompt: 'be brief' });
    const second = warm.start({ systemPrompt: 'be brief' });

    expect(first).not.toBe(second);
    expect(warm.liveCount()).toBe(2);
    expect(prompts).toEqual(['be brief', 'be brief']);
    const one = await warm.ask({ processId: first, userMessage: 'a', budgetMs: 1000 });
    const two = await warm.ask({ processId: first, userMessage: 'b', budgetMs: 1000 });

    expect(one).toMatchObject({ outcome: 'answered', text: 'turn 1', isError: false });
    expect(two).toMatchObject({ outcome: 'answered', text: 'turn 2' });
    expect(children[0]?.received.map((line) => JSON.parse(line).message.content)).toEqual([
      'a',
      'b',
    ]);
    expect(children[1]?.received).toEqual([]);
    expect(warm.calls().map((call) => call.processId)).toEqual([first, first]);
  });

  it('measures the first byte after the write, before the result', async () => {
    const { warm } = setupOf();
    const id = warm.start({ systemPrompt: 'x' });

    const reply = await warm.ask({ processId: id, userMessage: 'a', budgetMs: 1000 });

    expect(reply.firstByteMs).toBeGreaterThan(0);
    expect(reply.totalMs).toBeGreaterThan(reply.firstByteMs);
  });

  it('closes the child, and an ask on a closed process says closed', async () => {
    const { warm, children } = setupOf();
    const id = warm.start({ systemPrompt: 'x' });

    warm.close({ processId: id });
    const reply = await warm.ask({ processId: id, userMessage: 'a', budgetMs: 1000 });

    expect(children[0]?.isKilled()).toBe(true);
    expect(children[0]?.isEnded()).toBe(true);
    expect(reply.outcome).toBe('closed');
    expect(warm.liveCount()).toBe(0);
  });

  it('closes every child at the end', () => {
    const { warm, children } = setupOf();
    warm.start({ systemPrompt: 'x' });
    warm.start({ systemPrompt: 'x' });

    warm.closeAll();

    expect(children.every((child) => child.isKilled())).toBe(true);
    expect(warm.liveCount()).toBe(0);
  });

  it('stops a silent process at the budget and reports timedOut', async () => {
    const { warm, children } = setupOf({ shape: 'silent' });
    const id = warm.start({ systemPrompt: 'x' });

    const reply = await warm.ask({ processId: id, userMessage: 'a', budgetMs: 30 });

    expect(reply.outcome).toBe('timedOut');
    expect(children[0]?.isKilled()).toBe(true);
  });

  it('reports closed when the child exits before a result', async () => {
    const { warm } = setupOf({ shape: 'exit' });
    const id = warm.start({ systemPrompt: 'x' });

    const reply = await warm.ask({ processId: id, userMessage: 'a', budgetMs: 1000 });

    expect(reply.outcome).toBe('closed');
    expect(warm.liveCount()).toBe(0);
  });

  it('cancels the run that is waiting on a process', async () => {
    const { warm, children } = setupOf({ shape: 'silent' });
    const id = warm.start({ systemPrompt: 'x' });
    const waiting = warm.ask({ processId: id, userMessage: 'a', budgetMs: 5000, runId: 'run-1' });

    warm.cancel({ runId: 'run-1' });

    await expect(waiting).resolves.toMatchObject({ outcome: 'closed' });
    expect(children[0]?.isKilled()).toBe(true);
  });
});

describe('the warm invoke handlers', () => {
  const askThrough = async ({
    shape,
  }: Required<Setup>): Promise<{
    readonly rounds: ReadonlyArray<WarmRound>;
    readonly reply: unknown;
  }> => {
    const { warm } = setupOf({ shape });
    const rounds: Array<WarmRound> = [];
    const handlers = warmHandlersOf({ warm, onRound: (round) => rounds.push(round) });
    const { processId } = handlers.voice_warm_start({ args: { systemPrompt: 'x' } });
    const reply = await handlers.voice_warm_ask({
      args: { processId, userMessage: 'a', budgetMs: 1000 },
    });
    warm.closeAll();
    return { rounds, reply };
  };

  it('counts a good answer as a round with no failure', async () => {
    const { rounds, reply } = await askThrough({ shape: 'ok' });

    expect(rounds).toHaveLength(1);
    expect(rounds[0]?.failure).toBeNull();
    expect(reply).toMatchObject({ outcome: 'answered', isError: false });
  });

  it('counts an error result as a failed round and passes the error on', async () => {
    const { rounds, reply } = await askThrough({ shape: 'error' });

    expect(rounds[0]?.failure).toContain('warm ask error');
    expect(reply).toMatchObject({ isError: true });
  });

  it('counts an empty answer as a failed round and passes it on as an error', async () => {
    const { rounds, reply } = await askThrough({ shape: 'empty' });

    expect(rounds[0]?.failure).toBe('warm ask came back empty');
    expect(reply).toMatchObject({ isError: true, text: 'warm ask came back empty' });
  });

  it('counts a process that exited as a failed round', async () => {
    const { rounds } = await askThrough({ shape: 'exit' });

    expect(rounds[0]?.failure).toBe('warm ask closed');
  });
});
