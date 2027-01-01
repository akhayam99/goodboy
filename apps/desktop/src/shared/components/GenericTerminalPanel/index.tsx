import { useEffect, useMemo, useRef, useState } from 'react';
import type { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { RotateCcw } from '@goodboy/ui/icons';
import { IconButton, useIsDockRebuilt } from '@goodboy/ui';
import { useFindClaim } from '../../hooks/useFindClaim';
import { getAppliedTheme } from '../../lib/theme';
import { terminalFindOptions } from './terminalFindDecorations';
import { TerminalFindBar, type TerminalFindController } from './TerminalFindBar';
import { TerminalSelectionButton } from './TerminalSelectionButton';
import type { TerminalFileLink } from './fileLinkProvider';
import type { TerminalWebLinkHover, TerminalWebLinkOpen } from './registerWebLinks';
import { createTerminalInstance, type TerminalInstance } from './terminalInstance';
import { terminalInstanceCache } from './terminalInstanceCache';
import type { TerminalDriver, TerminalRenderer } from './terminalPanelTypes';
import { watchTerminalAtlas } from './watchTerminalAtlas';
import { watchTerminalFit } from './watchTerminalFit';

export type {
  TerminalChunk,
  TerminalDriver,
  TerminalRenderer,
  TerminalSnapshot,
} from './terminalPanelTypes';

type SelectionTextParams = {
  readonly text: string;
};

export type TerminalSelectionAction = {
  readonly label: string;
  readonly onAct: (params: SelectionTextParams) => void;
};

type Props = {
  readonly terminalId: string;
  readonly driver: TerminalDriver;
  readonly isActive: boolean;
  readonly isKeptAlive?: boolean;
  readonly renderer?: TerminalRenderer;
  readonly readOnly?: boolean;
  readonly exitMessage?: string;
  readonly onRestart?: () => void;
  readonly onExit?: (exitCode: number) => void;
  readonly selectionAction?: TerminalSelectionAction;
  readonly onOpenFileLink?: (link: TerminalFileLink) => void;
  readonly onOpenWebLink?: (link: TerminalWebLinkOpen) => void;
  readonly onWebLinkHover?: (hover: TerminalWebLinkHover | null) => void;
};

const DEFAULT_EXIT_MESSAGE = '\r\n\x1B[90m[process exited]\x1B[0m';

export const GenericTerminalPanel = ({
  terminalId,
  driver,
  isActive,
  isKeptAlive = false,
  renderer = 'webgl',
  readOnly = false,
  exitMessage = DEFAULT_EXIT_MESSAGE,
  onRestart,
  onExit,
  selectionAction,
  onOpenFileLink,
  onOpenWebLink,
  onWebLinkHover,
}: Props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<TerminalInstance | null>(null);
  const isDockRebuilt = useIsDockRebuilt();
  const isFocusHeldRef = useRef(isDockRebuilt && isActive);
  const [findStep, setFindStep] = useState<number | null>(null);
  const [hasSelection, setHasSelection] = useState(false);
  const isActiveRef = useRef(isActive);
  isActiveRef.current = isActive;
  const rendererRef = useRef(renderer);
  rendererRef.current = renderer;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }
    const instance = terminalInstanceCache.acquire({
      terminalId,
      isKeptAlive,
      create: () =>
        createTerminalInstance({
          terminalId,
          handlers: {
            driver,
            onExit,
            onOpenFind: () => {},
            openFile: onOpenFileLink,
            openWeb: onOpenWebLink,
            webHover: onWebLinkHover,
          },
          isReadOnly: readOnly,
          exitMessage,
          renderer: rendererRef.current,
        }),
    });
    instanceRef.current = instance;
    instance.handlers.driver = driver;
    instance.handlers.onOpenFind = () => setFindStep((previous) => (previous ?? 0) + 1);
    instance.setRenderer({ renderer: rendererRef.current });
    const detach = instance.attach({ container, isActive: isActiveRef.current });
    const term: Terminal = instance.term;
    setHasSelection(term.hasSelection());
    const selectionDisposable = term.onSelectionChange(() => setHasSelection(term.hasSelection()));
    const stopFit = watchTerminalFit({
      container,
      onFit: instance.fit,
      onPixelRatioChange: instance.refreshAtlas,
    });
    const stopAtlas = watchTerminalAtlas({ onRefresh: instance.refreshAtlas });

    return () => {
      stopAtlas();
      stopFit();
      selectionDisposable.dispose();
      detach();
      instance.handlers.onOpenFind = () => {};
      instance.handlers.onExit = undefined;
      instance.handlers.openFile = undefined;
      instance.handlers.openWeb = undefined;
      instance.handlers.webHover = undefined;
      instanceRef.current = null;
      terminalInstanceCache.release({ instance, isKeptAlive });
    };
  }, [terminalId]);

  useEffect(() => {
    const instance = instanceRef.current;
    if (instance === null) {
      return;
    }
    instance.handlers.onExit = onExit;
    instance.handlers.openFile = onOpenFileLink;
    instance.handlers.openWeb = onOpenWebLink;
    instance.handlers.webHover = onWebLinkHover;
    instance.isFindOpenRef.current = findStep !== null;
  });

  useEffect(() => {
    instanceRef.current?.setRenderer({ renderer });
  }, [renderer]);

  useEffect(() => {
    if (isActive) {
      const id = requestAnimationFrame(() => {
        instanceRef.current?.fit();
        const isHeld = isFocusHeldRef.current;
        isFocusHeldRef.current = false;
        if (!readOnly && !isHeld) {
          instanceRef.current?.term.focus();
        }
      });
      return () => cancelAnimationFrame(id);
    }
  }, [isActive, readOnly]);

  useFindClaim({
    open: () => setFindStep((previous) => (previous ?? 0) + 1),
    isOn: isActive,
    isFocused: () => containerRef.current?.contains(document.activeElement) === true,
  });

  const findController = useMemo(
    (): TerminalFindController => ({
      findNext: (findTerm) => {
        const instance = instanceRef.current;
        if (instance === null) {
          return;
        }
        instance.findTermRef.current = findTerm;
        instance.searchAddon.findNext(findTerm, terminalFindOptions({ theme: getAppliedTheme() }));
      },
      findPrevious: (findTerm) => {
        const instance = instanceRef.current;
        if (instance === null) {
          return;
        }
        instance.findTermRef.current = findTerm;
        instance.searchAddon.findPrevious(
          findTerm,
          terminalFindOptions({ theme: getAppliedTheme() }),
        );
      },
      clear: () => {
        const instance = instanceRef.current;
        if (instance === null) {
          return;
        }
        instance.findTermRef.current = '';
        instance.searchAddon.clearDecorations();
      },
      onResults: (listener) => {
        const disposable = instanceRef.current?.searchAddon.onDidChangeResults((event) =>
          listener({ index: event.resultIndex, count: event.resultCount }),
        );
        return () => disposable?.dispose();
      },
    }),
    [],
  );

  const closeFind = () => {
    if (instanceRef.current !== null) {
      instanceRef.current.isFindOpenRef.current = false;
    }
    setFindStep(null);
    instanceRef.current?.term.focus();
  };

  return (
    <div className="relative size-full overflow-hidden" inert={!isActive} aria-hidden={!isActive}>
      <div
        ref={containerRef}
        role="group"
        aria-label="Terminal"
        className="size-full overflow-hidden"
      />
      {findStep === null ? null : (
        <TerminalFindBar controller={findController} step={findStep} onClose={closeFind} />
      )}
      {selectionAction !== undefined && hasSelection && isActive ? (
        <TerminalSelectionButton
          action={selectionAction}
          selectedText={() => instanceRef.current?.term.getSelection() ?? ''}
        />
      ) : null}
      {onRestart && findStep === null ? (
        <IconButton
          icon={RotateCcw}
          label="Restart shell"
          size="xs"
          onClick={onRestart}
          className="absolute right-2 top-2 z-10 bg-background backdrop-blur"
        />
      ) : null}
    </div>
  );
};
