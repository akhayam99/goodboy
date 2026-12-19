import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type RefObject,
} from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { BrowserPaneModel, BrowserTabListScope } from '../../types';

type Params = {
  readonly model: BrowserPaneModel;
};

type TextParams = {
  readonly text: string;
};

type FocusParams = {
  readonly isFocused: boolean;
};

type HighlightParams = {
  readonly index: number;
};

type ActiveParams = {
  readonly id: string | null;
};

type ScopeParams = {
  readonly scope: BrowserTabListScope;
};

type RunParams = {
  readonly isAlternate: boolean;
};

export type CommandKeys = (event: KeyboardEvent<HTMLInputElement>) => void;

export type CommandRun = (params: RunParams) => void;

export type CommandField = {
  readonly fieldRef: RefObject<HTMLInputElement | null>;
  readonly pillRef: RefObject<HTMLButtonElement | null>;
  readonly keysRef: RefObject<CommandKeys | null>;
  readonly runRef: RefObject<CommandRun | null>;
  readonly submit: () => Promise<void>;
  readonly value: string;
  readonly query: string;
  readonly isFieldShown: boolean;
  readonly isOpen: boolean;
  readonly isListing: boolean;
  readonly scopeChoice: BrowserTabListScope | null;
  readonly setScope: (params: ScopeParams) => void;
  readonly listId: string;
  readonly highlight: number;
  readonly activeId: string | null;
  readonly setHighlight: (params: HighlightParams) => void;
  readonly setActiveId: (params: ActiveParams) => void;
  readonly edit: () => void;
  readonly type: (params: TextParams) => void;
  readonly setFocused: (params: FocusParams) => void;
  readonly leave: () => void;
  readonly close: () => void;
};

export const useCommandField = ({ model }: Params): CommandField => {
  const [draft, setDraft] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [isListing, setIsListing] = useState(false);
  const [scopeChoice, setScopeChoice] = useState<BrowserTabListScope | null>(null);
  const [highlight, setHighlight] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const listId = useId();
  const fieldRef = useRef<HTMLInputElement | null>(null);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const shouldFocusPillRef = useRef(false);
  const keysRef = useRef<CommandKeys | null>(null);
  const runRef = useRef<CommandRun | null>(null);
  const isEmpty = model.shown === null;
  const isFieldShown = isEmpty || isEditing;
  const isTyped = (draft ?? '').trim() !== '';
  const isOpen = isFieldShown && isFocused && (isTyped || isListing);
  const shownId = model.shown?.tab.id ?? null;
  const { sessionId } = model;
  const ask = useAppStore((state) => state.browserTabListAsks[sessionId]);

  useEffect(() => {
    setDraft(null);
    setIsEditing(false);
  }, [shownId]);

  useEffect(() => {
    if (ask === undefined) {
      return;
    }
    useAppStore.getState().clearBrowserTabListAsk({ sessionId });
    setIsEditing(true);
    setIsListing(true);
    setScopeChoice(null);
    setDraft(ask.words.trim() === '' ? null : ask.words);
    setHighlight(0);
    fieldRef.current?.focus({ preventScroll: true });
  }, [ask, sessionId]);

  useEffect(() => {
    if (!isFieldShown) {
      return;
    }
    if (isEmpty) {
      setDraft(null);
    }
    fieldRef.current?.focus({ preventScroll: true });
  }, [isFieldShown, isEmpty, model.isDrafting]);

  useEffect(() => {
    if (isFieldShown || !shouldFocusPillRef.current) {
      return;
    }
    shouldFocusPillRef.current = false;
    pillRef.current?.focus({ preventScroll: true });
  }, [isFieldShown]);

  const leave = (): void => {
    setDraft(null);
    setIsEditing(false);
    setIsListing(false);
    setScopeChoice(null);
    setHighlight(0);
  };

  const showActive = useCallback(({ id }: ActiveParams) => setActiveId(id), []);

  const close = (): void => {
    leave();
    fieldRef.current?.blur();
  };

  const escape = (): void => {
    shouldFocusPillRef.current = !isEmpty;
    close();
  };

  useEscapeLayer(escape, (isFieldShown && isFocused) || (isEditing && !isEmpty));

  const value = draft ?? (isListing ? '' : model.address);

  return {
    fieldRef,
    pillRef,
    keysRef,
    runRef,
    submit: async () => {
      const run = runRef.current;
      if (run !== null) {
        run({ isAlternate: false });
        return;
      }
      if (value.trim() === '') {
        return;
      }
      const isDone = await model.submit({ text: value });
      if (isDone) {
        close();
      }
    },
    value,
    query: draft ?? '',
    isFieldShown,
    isOpen,
    isListing,
    scopeChoice,
    setScope: ({ scope }) => {
      setScopeChoice(scope);
      setHighlight(0);
    },
    listId,
    highlight,
    activeId: isOpen ? activeId : null,
    setHighlight: ({ index }) => setHighlight(index),
    setActiveId: showActive,
    edit: () => {
      if (isFieldShown) {
        fieldRef.current?.focus({ preventScroll: true });
        return;
      }
      setIsEditing(true);
    },
    type: ({ text }) => {
      setDraft(text);
      setHighlight(0);
    },
    setFocused: ({ isFocused: isNowFocused }) => {
      setIsFocused(isNowFocused);
      if (!isNowFocused && !isEmpty) {
        leave();
      }
    },
    leave,
    close,
  };
};
