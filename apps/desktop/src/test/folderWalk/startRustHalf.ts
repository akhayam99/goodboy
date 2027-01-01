import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

type Params = Readonly<{
  binary: string;
  env: Readonly<Record<string, string>>;
}>;

type Answered = Readonly<{
  id: number;
  value: unknown;
  error: unknown;
}>;

type Waiting = Readonly<{
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
}>;

type AskParams = Readonly<{
  command: string;
  args: unknown;
}>;

export type RustHalf = Readonly<{
  ask: (params: AskParams) => Promise<unknown>;
  stop: () => Promise<void>;
}>;

const TEST_NAME = 'folder_walk_tests::answers_the_folder_walk';
const ANSWER = '@walk ';

export const startRustHalf = ({ binary, env }: Params): RustHalf => {
  const waiting = new Map<number, Waiting>();
  const child = spawn(binary, ['--ignored', '--exact', TEST_NAME, '--nocapture'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, ...env },
  });
  const closed = new Promise<void>((resolve) => {
    child.on('close', () => resolve());
  });
  let lastId = 0;
  createInterface({ input: child.stdout }).on('line', (line) => {
    if (!line.startsWith(ANSWER)) {
      return;
    }
    const { id, value, error }: Answered = JSON.parse(line.slice(ANSWER.length));
    const asker = waiting.get(id);
    waiting.delete(id);
    if (error === null) {
      asker?.resolve(value);
      return;
    }
    asker?.reject(error);
  });
  void closed.then(() => {
    for (const { reject } of waiting.values()) {
      reject(new Error('the Rust half stopped'));
    }
    waiting.clear();
  });
  return {
    ask: ({ command, args }) =>
      new Promise((resolve, reject) => {
        lastId += 1;
        waiting.set(lastId, { resolve, reject });
        child.stdin.write(`${JSON.stringify({ id: lastId, command, args: args ?? {} })}\n`);
      }),
    stop: async () => {
      child.stdin.end();
      await closed;
    },
  };
};
