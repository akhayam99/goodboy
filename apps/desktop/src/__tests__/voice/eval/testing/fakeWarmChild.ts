import { EventEmitter } from 'node:events';
import type { WarmChild } from '../createWarmCli';

export type FakeShape = 'ok' | 'error' | 'empty' | 'silent' | 'exit';

type Params = {
  readonly shape?: FakeShape;
  readonly delayMs?: number;
  readonly textOf?: () => string;
};

export type FakeWarmChild = WarmChild & {
  readonly received: ReadonlyArray<string>;
  readonly isKilled: () => boolean;
  readonly isEnded: () => boolean;
};

export const fakeWarmChild = ({
  shape = 'ok',
  delayMs = 5,
  textOf,
}: Params = {}): FakeWarmChild => {
  const out = new EventEmitter();
  const events = new EventEmitter();
  const received: Array<string> = [];
  let isKilled = false;
  let isEnded = false;
  const emit = ({ value }: { value: unknown }): void => {
    out.emit('data', Buffer.from(`${JSON.stringify(value)}\n`));
  };
  emit({ value: { type: 'system', subtype: 'init' } });
  return {
    received,
    isKilled: () => isKilled,
    isEnded: () => isEnded,
    stdin: {
      write: (text: string) => {
        received.push(text);
        if (shape === 'silent') {
          return;
        }
        setTimeout(() => {
          if (shape === 'exit') {
            events.emit('close');
            return;
          }
          emit({ value: { type: 'assistant', message: { content: 'thinking' } } });
          setTimeout(() => {
            emit({
              value: {
                type: 'result',
                subtype: shape === 'error' ? 'error_during_execution' : 'success',
                is_error: shape === 'error',
                result:
                  shape === 'empty' || shape === 'error'
                    ? ''
                    : (textOf?.() ?? `turn ${received.length}`),
              },
            });
          }, delayMs);
        }, delayMs);
      },
      end: () => {
        isEnded = true;
      },
    },
    stdout: {
      on: (event, listener) => out.on(event, listener),
    },
    on: (event, listener) => events.on(event, listener),
    kill: () => {
      isKilled = true;
    },
  };
};
