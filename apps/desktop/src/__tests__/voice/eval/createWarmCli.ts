import { spawn } from 'node:child_process';
import { parse } from 'node:path';
import { claudeCliArgsOf } from './claudeCliArgsOf';
import { warmResultOf } from './warmResultOf';
import { warmUserLineOf } from './warmUserLineOf';

export type WarmChild = {
  readonly stdin: { readonly write: (text: string) => unknown; readonly end: () => unknown };
  readonly stdout: { readonly on: (event: 'data', listener: (chunk: Buffer) => void) => unknown };
  readonly on: (event: 'close' | 'error', listener: () => void) => unknown;
  readonly kill: () => unknown;
};

export type WarmReplyOutcome = 'answered' | 'timedOut' | 'closed';

export type WarmReply = {
  readonly outcome: WarmReplyOutcome;
  readonly text: string;
  readonly isError: boolean;
  readonly firstByteMs: number;
  readonly totalMs: number;
};

export type WarmCall = {
  readonly processId: string;
  readonly outcome: WarmReplyOutcome;
  readonly firstByteMs: number;
  readonly totalMs: number;
};

type SpawnParams = {
  readonly systemPrompt: string;
};

type StartParams = {
  readonly systemPrompt: string;
};

type AskParams = {
  readonly processId: string;
  readonly userMessage: string;
  readonly budgetMs: number;
  readonly runId?: string | null;
};

type CloseParams = {
  readonly processId: string;
};

type CancelParams = {
  readonly runId: string;
};

type Deps = {
  readonly spawnChild?: (params: SpawnParams) => WarmChild;
};

export type WarmCli = {
  readonly start: (params: StartParams) => string;
  readonly ask: (params: AskParams) => Promise<WarmReply>;
  readonly close: (params: CloseParams) => void;
  readonly cancel: (params: CancelParams) => void;
  readonly closeAll: () => void;
  readonly calls: () => ReadonlyArray<WarmCall>;
  readonly liveCount: () => number;
};

type FinishParams = {
  readonly processId: string;
  readonly reply: WarmReply;
};

type ClosedReplyParams = {
  readonly pending: Pending;
};

type LineParams = {
  readonly processId: string;
  readonly line: string;
};

type Pending = {
  readonly wroteAt: number;
  readonly runId: string | null;
  readonly settle: (reply: WarmReply) => void;
  firstAt: number | null;
};

type Proc = {
  readonly child: WarmChild;
  buffer: string;
  pending: Pending | null;
  isClosed: boolean;
};

const spawnClaude = ({ systemPrompt }: SpawnParams): WarmChild =>
  spawn('claude', [...claudeCliArgsOf({ systemPrompt, isStreaming: true })], {
    cwd: parse(process.cwd()).root,
  });

export const createWarmCli = ({ spawnChild = spawnClaude }: Deps = {}): WarmCli => {
  const procs = new Map<string, Proc>();
  const calls: Array<WarmCall> = [];
  let count = 0;

  const finish = ({ processId, reply }: FinishParams): void => {
    const proc = procs.get(processId);
    const pending = proc?.pending ?? null;
    if (proc === undefined || pending === null) {
      return;
    }
    proc.pending = null;
    calls.push({
      processId,
      outcome: reply.outcome,
      firstByteMs: reply.firstByteMs,
      totalMs: reply.totalMs,
    });
    pending.settle(reply);
  };

  const closedReplyOf = ({ pending }: ClosedReplyParams): WarmReply => {
    const now = Date.now();
    return {
      outcome: 'closed',
      text: '',
      isError: false,
      firstByteMs: pending.firstAt === null ? 0 : pending.firstAt - pending.wroteAt,
      totalMs: now - pending.wroteAt,
    };
  };

  const shut = ({ processId }: CloseParams): void => {
    const proc = procs.get(processId);
    if (proc === undefined || proc.isClosed) {
      return;
    }
    proc.isClosed = true;
    if (proc.pending !== null) {
      finish({ processId, reply: closedReplyOf({ pending: proc.pending }) });
    }
    proc.child.stdin.end();
    proc.child.kill();
    procs.delete(processId);
  };

  const onLine = ({ processId, line }: LineParams): void => {
    const proc = procs.get(processId);
    const pending = proc?.pending ?? null;
    if (proc === undefined || pending === null || line.trim() === '') {
      return;
    }
    const now = Date.now();
    pending.firstAt ??= now;
    const result = warmResultOf({ line });
    if (result === null) {
      return;
    }
    finish({
      processId,
      reply: {
        outcome: 'answered',
        text: result.text,
        isError: result.isError,
        firstByteMs: pending.firstAt - pending.wroteAt,
        totalMs: now - pending.wroteAt,
      },
    });
  };

  const start = ({ systemPrompt }: StartParams): string => {
    count += 1;
    const processId = `eval-warm-${count}`;
    const child = spawnChild({ systemPrompt });
    const proc: Proc = { child, buffer: '', pending: null, isClosed: false };
    procs.set(processId, proc);
    child.stdout.on('data', (chunk: Buffer) => {
      proc.buffer += chunk.toString();
      const lines = proc.buffer.split('\n');
      proc.buffer = lines.pop() ?? '';
      for (const line of lines) {
        onLine({ processId, line });
      }
    });
    const onEnd = (): void => shut({ processId });
    child.on('close', onEnd);
    child.on('error', onEnd);
    return processId;
  };

  const ask = ({ processId, userMessage, budgetMs, runId = null }: AskParams): Promise<WarmReply> =>
    new Promise((resolve) => {
      const proc = procs.get(processId);
      if (proc === undefined || proc.isClosed || proc.pending !== null) {
        resolve({ outcome: 'closed', text: '', isError: false, firstByteMs: 0, totalMs: 0 });
        return;
      }
      const timer = setTimeout(() => {
        if (proc.pending !== null) {
          const now = Date.now();
          const waited = now - proc.pending.wroteAt;
          finish({
            processId,
            reply: {
              outcome: 'timedOut',
              text: '',
              isError: false,
              firstByteMs: waited,
              totalMs: waited,
            },
          });
        }
        shut({ processId });
      }, budgetMs);
      proc.pending = {
        wroteAt: Date.now(),
        runId,
        firstAt: null,
        settle: (reply) => {
          clearTimeout(timer);
          resolve(reply);
        },
      };
      proc.child.stdin.write(warmUserLineOf({ text: userMessage }));
    });

  const cancel = ({ runId }: CancelParams): void => {
    for (const [processId, proc] of procs) {
      if (proc.pending?.runId === runId) {
        shut({ processId });
      }
    }
  };

  const closeAll = (): void => {
    for (const processId of [...procs.keys()]) {
      shut({ processId });
    }
  };

  return {
    start,
    ask,
    close: shut,
    cancel,
    closeAll,
    calls: () => calls,
    liveCount: () => procs.size,
  };
};
