import { readFileSync } from 'fs';
import { join } from 'path';
import { runInThisContext } from 'vm';

const ACT_DIR = join(__dirname, '..', '..', '..', 'src-tauri', 'src', 'browser', 'act');

const LIVE = readFileSync(join(ACT_DIR, 'live.rs'), 'utf8');

const SCRIPT = [
  ...LIVE.slice(LIVE.indexOf('const ACT_SCRIPT'), LIVE.indexOf('static NEXT_ASK')).matchAll(
    /include_str!\("([^"]+)"\)/g,
  ),
]
  .map((match) => readFileSync(join(ACT_DIR, match[1] ?? ''), 'utf8'))
  .join('\n');

const SECRETS = JSON.stringify([{ words: ['otp'], prefix: false }]);

const CLOSED = JSON.stringify(['delete', 'sign in']);

export type ActScriptAnswer = {
  readonly error?: string;
  readonly goal?: string;
  readonly way?: string;
  readonly landed?: Readonly<{
    readonly pending: number;
    readonly busy: number;
    readonly shown: number;
    readonly isHeld: boolean;
    readonly isTouched: boolean;
    readonly message: string;
  }>;
  readonly name?: string;
  readonly refs?: ReadonlyArray<string>;
  readonly bound?: string;
  readonly isChanged?: boolean;
  readonly field?: Readonly<{
    readonly text: string;
    readonly characters: number;
    readonly isAsTyped: boolean;
  }>;
  readonly control?: Readonly<Record<string, unknown>> | null;
  readonly controls?: ReadonlyArray<Readonly<Record<string, unknown>>>;
};

export type ActScriptParams = {
  readonly op: string;
  readonly ref?: string;
  readonly expect?: string;
  readonly text?: string;
  readonly option?: string;
  readonly to?: string;
  readonly site?: string;
  readonly store?: string;
  readonly isAsked?: boolean;
  readonly isPageRead?: boolean;
};

type Runner = (args: Readonly<Record<string, string>>) => Promise<string>;

const RUNNER: Runner = runInThisContext(
  `(async ({ op, ref, text, option, to, expect, deadline, secrets, site, store, asked, watched, closed }) => {\n${SCRIPT}\n})`,
);

export const runActScript = async ({
  op,
  ref = '',
  expect = '',
  text = '',
  option = '',
  to = 'down',
  site = location.origin,
  store = 'store-1',
  isAsked = false,
  isPageRead = false,
}: ActScriptParams): Promise<ActScriptAnswer> =>
  JSON.parse(
    await RUNNER({
      op,
      ref,
      text,
      option,
      to,
      expect,
      deadline: '0',
      secrets: SECRETS,
      site,
      store,
      asked: isAsked ? 'yes' : '',
      watched: isPageRead ? 'yes' : '',
      closed: CLOSED,
    }),
  );
