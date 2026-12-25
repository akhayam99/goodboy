// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./loadWebglRenderer', () => ({ loadWebglRenderer: () => null }));

import { createTerminalInstance, type TerminalInstance } from './terminalInstance';
import type { TerminalChunk, TerminalDriver } from './terminalPanelTypes';

const clipboard = { readText: vi.fn(), writeText: vi.fn() };
const sent = vi.fn();

let terminal: TerminalInstance | null = null;
let emit: (chunk: TerminalChunk) => void = () => {};
let exit: (exitCode: number) => void = () => {};

type BytesParams = { readonly text: string };

const bytesOf = ({ text }: BytesParams): Uint8Array => new TextEncoder().encode(text);

const copyOf = ({ text }: BytesParams): string => `\u001b]52;c;${btoa(text)}\u0007`;

const QUERY = '\u001b]52;c;?\u0007';

type OpenParams = {
  readonly snapshot?: string;
  readonly isReadOnly?: boolean;
};

const settle = async (): Promise<void> => {
  await vi.waitFor(() => expect(emit).not.toBe(idle));
  for (let turn = 0; turn < 10; turn += 1) {
    await Promise.resolve();
  }
  await new Promise<void>((resolve) => {
    terminal?.term.write('', resolve);
  });
};

const idle = (): void => {};

const open = async ({ snapshot, isReadOnly = false }: OpenParams = {}): Promise<void> => {
  const driver: TerminalDriver = {
    write: sent,
    resize: () => undefined,
    onOutput: async (listener) => {
      emit = listener;
      return () => undefined;
    },
    onExit: async (listener) => {
      exit = listener;
      return () => undefined;
    },
    ...(snapshot === undefined
      ? {}
      : {
          snapshot: async () => ({ bytes: bytesOf({ text: snapshot }), offset: 0, exitCode: null }),
        }),
  };
  terminal = createTerminalInstance({
    terminalId: 'ledger-core::t1',
    handlers: {
      driver,
      onExit: undefined,
      onOpenFind: () => undefined,
      openFile: undefined,
      openWeb: undefined,
      webHover: undefined,
    },
    isReadOnly,
    exitMessage: '',
    renderer: 'plain',
  });
  terminal.attach({ container: document.body, isActive: true });
  await settle();
};

const print = async ({ text }: BytesParams): Promise<void> => {
  emit({ bytes: bytesOf({ text }), offset: null });
  await settle();
};

beforeEach(() => {
  emit = idle;
  clipboard.readText.mockReset().mockResolvedValue('northwind-private');
  clipboard.writeText.mockReset().mockResolvedValue(undefined);
  sent.mockReset();
  Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
});

afterEach(() => {
  terminal?.dispose();
  terminal = null;
  Reflect.deleteProperty(navigator, 'clipboard');
  vi.restoreAllMocks();
});

describe('the clipboard and terminal output', () => {
  it('copies what a program sends while the terminal is live and focused', async () => {
    await open();
    terminal?.term.focus();
    await print({ text: copyOf({ text: 'harborline' }) });
    expect(clipboard.writeText.mock.calls).toEqual([['harborline']]);
  });

  it('changes nothing while the focus is elsewhere', async () => {
    await open();
    await print({ text: copyOf({ text: 'harborline' }) });
    terminal?.term.focus();
    vi.mocked(document.hasFocus).mockReturnValue(false);
    await print({ text: copyOf({ text: 'harborline' }) });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it('changes nothing when old output is drawn again', async () => {
    const opened = open({ snapshot: `${copyOf({ text: 'old' })}${QUERY}` });
    terminal?.term.focus();
    await opened;
    expect(clipboard.writeText).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();

    await print({ text: copyOf({ text: 'new' }) });
    expect(clipboard.writeText.mock.calls).toEqual([['new']]);
  });

  it('never reads the clipboard and never answers a program that asks for it', async () => {
    await open();
    terminal?.term.focus();
    await print({ text: QUERY });
    await settle();
    expect(clipboard.readText).not.toHaveBeenCalled();
    expect(sent).not.toHaveBeenCalled();
  });

  it('never empties the clipboard for a text it cannot decode', async () => {
    await open();
    terminal?.term.focus();
    await print({ text: '\u001b]52;c;%%%\u0007' });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });

  it('changes nothing from a terminal that ended or that only shows output', async () => {
    await open();
    terminal?.term.focus();
    exit(0);
    await print({ text: copyOf({ text: 'late' }) });
    terminal?.dispose();

    emit = idle;
    await open({ isReadOnly: true });
    terminal?.term.focus();
    await print({ text: copyOf({ text: 'shown' }) });
    expect(clipboard.writeText).not.toHaveBeenCalled();
  });
});
