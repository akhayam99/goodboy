import { Terminal } from '@xterm/xterm';
import type { WebglAddon } from '@xterm/addon-webgl';
import { FitAddon } from '@xterm/addon-fit';
import { Unicode11Addon } from '@xterm/addon-unicode11';
import { SearchAddon } from '@xterm/addon-search';
import type { MutableRefObject } from 'react';
import { getAppliedTheme, subscribeAppliedTheme } from '../../lib/theme';
import { resolveTerminalTheme } from './terminal-theme';
import { bufferText, registerTerminalText } from './terminalText';
import { nudgeTerminalSize } from './nudgeTerminalSize';
import { outputClipboardAddon } from './outputClipboardAddon';
import { terminalKeyHandler } from './terminalKeyHandler';
import type { TerminalFileLink } from './fileLinkProvider';
import { loadWebglRenderer } from './loadWebglRenderer';
import { registerFileLinks } from './registerFileLinks';
import {
  registerWebLinks,
  type TerminalWebLinkHover,
  type TerminalWebLinkOpen,
} from './registerWebLinks';
import { TERMINAL_FONT_FAMILY, TERMINAL_FONT_SIZE } from './terminalFont';
import type { TerminalChunk, TerminalDriver, TerminalRenderer } from './terminalPanelTypes';

export type TerminalHandlers = {
  driver: TerminalDriver;
  onExit: ((exitCode: number) => void) | undefined;
  onOpenFind: () => void;
  openFile: ((link: TerminalFileLink) => void) | undefined;
  openWeb: ((link: TerminalWebLinkOpen) => void) | undefined;
  webHover: ((hover: TerminalWebLinkHover | null) => void) | undefined;
};

type CreateParams = {
  readonly terminalId: string;
  readonly handlers: TerminalHandlers;
  readonly isReadOnly: boolean;
  readonly exitMessage: string;
  readonly renderer: TerminalRenderer;
};

type AttachParams = {
  readonly container: HTMLElement;
  readonly isActive: boolean;
};

type ChunkParams = {
  readonly chunk: TerminalChunk;
};

type ExitParams = {
  readonly exitCode: number;
};

type RendererParams = {
  readonly renderer: TerminalRenderer;
};

export type TerminalInstance = {
  readonly terminalId: string;
  readonly term: Terminal;
  readonly searchAddon: SearchAddon;
  readonly handlers: TerminalHandlers;
  readonly isFindOpenRef: MutableRefObject<boolean>;
  readonly findTermRef: MutableRefObject<string>;
  readonly attach: (params: AttachParams) => () => void;
  readonly fit: () => void;
  readonly refreshAtlas: () => void;
  readonly setRenderer: (params: RendererParams) => void;
  readonly dispose: () => void;
};

type ReadParams<T> = {
  readonly read: () => T;
};

const handlerRef = <T>({ read }: ReadParams<T>): MutableRefObject<T> => ({
  get current(): T {
    return read();
  },
  set current(_value: T) {},
});

type State = {
  container: HTMLElement | null;
  isOpen: boolean;
  isDisposed: boolean;
  renderer: TerminalRenderer;
  webgl: WebglAddon | null;
  isLive: boolean;
};

export const createTerminalInstance = ({
  terminalId,
  handlers,
  isReadOnly,
  exitMessage,
  renderer,
}: CreateParams): TerminalInstance => {
  const state: State = {
    container: null,
    isOpen: false,
    isDisposed: false,
    renderer,
    webgl: null,
    isLive: handlers.driver.snapshot === undefined,
  };
  const host = document.createElement('div');
  host.className = 'size-full';
  const isFindOpenRef = { current: false };
  const findTermRef = { current: '' };

  const term = new Terminal({
    scrollback: 5000,
    fontFamily: TERMINAL_FONT_FAMILY,
    fontSize: TERMINAL_FONT_SIZE,
    lineHeight: 1.4,
    cursorBlink: true,
    cursorInactiveStyle: 'outline',
    macOptionClickForcesSelection: true,
    rescaleOverlappingGlyphs: true,
    theme: resolveTerminalTheme({ theme: getAppliedTheme() }),
    disableStdin: isReadOnly,
    allowProposedApi: true,
  });
  const fitAddon = new FitAddon();
  term.loadAddon(fitAddon);
  term.loadAddon(new Unicode11Addon());
  term.unicode.activeVersion = '11';
  term.loadAddon(
    outputClipboardAddon({
      canCopy: () =>
        state.isLive &&
        !state.isDisposed &&
        !isReadOnly &&
        document.hasFocus() &&
        document.activeElement === term.textarea,
    }),
  );
  registerWebLinks({
    term,
    openRef: handlerRef({ read: () => handlers.openWeb }),
    hoverRef: handlerRef({ read: () => handlers.webHover }),
  });
  registerFileLinks({
    term,
    openRef: handlerRef({ read: () => handlers.openFile }),
  });
  const searchAddon = new SearchAddon();
  term.loadAddon(searchAddon);
  term.attachCustomKeyEventHandler(
    terminalKeyHandler({
      term,
      searchAddon,
      isReadOnly,
      isFindOpenRef,
      findTermRef,
      onOpenFind: () => handlers.onOpenFind(),
    }),
  );

  const refreshAtlas = (): void => {
    if (state.isDisposed || !state.isOpen) {
      return;
    }
    term.clearTextureAtlas();
    term.refresh(0, term.rows - 1);
  };

  const applyRenderer = (): void => {
    if (!state.isOpen) {
      return;
    }
    if (state.renderer === 'plain') {
      state.webgl?.dispose();
      state.webgl = null;
      return;
    }
    if (state.webgl === null) {
      state.webgl = loadWebglRenderer({
        term,
        onLoss: () => {
          state.webgl = null;
        },
      });
    }
  };

  const fit = (): void => {
    const container = state.container;
    if (state.isDisposed || container === null) {
      return;
    }
    if (container.clientWidth === 0 || container.clientHeight === 0) {
      return;
    }
    fitAddon.fit();
    handlers.driver.resize(term.cols, term.rows);
  };

  const unregisterText = registerTerminalText({
    terminalId,
    reader: () => bufferText({ buffer: term.buffer.active }),
  });
  const dataDisposable = isReadOnly
    ? null
    : term.onData((data) => {
        handlers.driver.write(data);
      });
  const stopTheme = subscribeAppliedTheme(() => {
    term.options.theme = resolveTerminalTheme({ theme: getAppliedTheme() });
    refreshAtlas();
  });

  let unlistenOutput: (() => void) | null = null;
  let unlistenExit: (() => void) | null = null;
  let hasSyncedFirstOutput = false;
  let hasExited = false;
  let snapshotEnd: number | null = null;
  let isReplaying = handlers.driver.snapshot !== undefined;
  let cancelNudge = () => {};
  const pending: TerminalChunk[] = [];

  const writeChunk = ({ chunk }: ChunkParams) => {
    let bytes = chunk.bytes;
    if (chunk.offset !== null && snapshotEnd !== null) {
      const skip = snapshotEnd - chunk.offset;
      if (skip >= bytes.length) {
        return;
      }
      if (skip > 0) {
        bytes = bytes.subarray(skip);
      }
    }
    term.write(bytes);
    if (!hasSyncedFirstOutput) {
      hasSyncedFirstOutput = true;
      fit();
    }
  };

  const finish = ({ exitCode }: ExitParams) => {
    if (hasExited) {
      return;
    }
    hasExited = true;
    state.isLive = false;
    if (exitMessage !== '') {
      term.writeln(exitMessage);
    }
    handlers.onExit?.(exitCode);
  };

  const start = async () => {
    const driver = handlers.driver;
    const stopOutput = await driver.onOutput((chunk) => {
      if (state.isDisposed) {
        return;
      }
      if (isReplaying) {
        pending.push(chunk);
        return;
      }
      writeChunk({ chunk });
    });
    if (state.isDisposed) {
      stopOutput();
      return;
    }
    unlistenOutput = stopOutput;
    const stopExit = await driver.onExit((exitCode) => {
      if (!state.isDisposed) {
        finish({ exitCode });
      }
    });
    if (state.isDisposed) {
      stopExit();
      return;
    }
    unlistenExit = stopExit;
    if (driver.snapshot === undefined) {
      return;
    }
    const snapshot = await driver.snapshot();
    if (state.isDisposed) {
      return;
    }
    if (snapshot !== null) {
      snapshotEnd = snapshot.offset + snapshot.bytes.length;
      if (snapshot.bytes.length > 0) {
        term.write(snapshot.bytes);
        hasSyncedFirstOutput = true;
        fit();
        cancelNudge();
        cancelNudge = nudgeTerminalSize({
          size: () => term,
          resize: handlers.driver.resize,
        });
      }
    }
    isReplaying = false;
    for (const chunk of pending.splice(0)) {
      writeChunk({ chunk });
    }
    term.write('', () => {
      state.isLive = !hasExited;
    });
    if (snapshot !== null && snapshot.exitCode !== null) {
      finish({ exitCode: snapshot.exitCode });
    }
  };

  const attach = ({ container, isActive }: AttachParams): (() => void) => {
    if (state.isDisposed) {
      return () => {};
    }
    state.container = container;
    container.appendChild(host);
    const isFirst = !state.isOpen;
    if (isFirst) {
      term.open(host);
      state.isOpen = true;
      applyRenderer();
    }
    if (isActive) {
      fit();
    }
    if (isFirst) {
      void start();
    }
    if (!isFirst) {
      refreshAtlas();
    }
    return () => {
      if (state.container === container) {
        state.container = null;
      }
      host.remove();
    };
  };

  const setRenderer = ({ renderer: next }: RendererParams): void => {
    if (state.renderer === next) {
      return;
    }
    state.renderer = next;
    applyRenderer();
    refreshAtlas();
  };

  const dispose = (): void => {
    if (state.isDisposed) {
      return;
    }
    state.isDisposed = true;
    cancelNudge();
    unregisterText();
    stopTheme();
    dataDisposable?.dispose();
    unlistenOutput?.();
    unlistenExit?.();
    host.remove();
    term.dispose();
  };

  return {
    terminalId,
    term,
    searchAddon,
    handlers,
    isFindOpenRef,
    findTermRef,
    attach,
    fit,
    refreshAtlas,
    setRenderer,
    dispose,
  };
};
