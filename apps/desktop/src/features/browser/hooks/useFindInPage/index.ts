import { useEffect, useRef, useState } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import type { BrowserPaneModel } from '../../types';

type Params = {
  readonly model: BrowserPaneModel;
};

type TextParams = {
  readonly text: string;
};

type SearchParams = {
  readonly text: string;
  readonly isBackwards: boolean;
  readonly isFresh: boolean;
};

type WalkParams = {
  readonly isBackwards: boolean;
};

export type FindOutcome = 'idle' | 'found' | 'missing' | 'failed';

type Position = {
  readonly count: number;
  readonly index: number | null;
};

const NO_POSITION: Position = { count: 0, index: null };

export type FindInPage = {
  readonly focusStep: number;
  readonly isOpen: boolean;
  readonly text: string;
  readonly outcome: FindOutcome;
  readonly position: Position;
  readonly open: () => void;
  readonly type: (params: TextParams) => void;
  readonly walk: (params: WalkParams) => void;
  readonly close: () => void;
};

export const useFindInPage = ({ model }: Params): FindInPage => {
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState<FindOutcome>('idle');
  const [position, setPosition] = useState<Position>(NO_POSITION);
  const [focusStep, setFocusStep] = useState(0);
  const latestRef = useRef(0);
  const shownId = model.shown?.tab.id ?? null;

  useEffect(() => {
    latestRef.current += 1;
    setOutcome('idle');
    setPosition(NO_POSITION);
  }, [shownId]);

  const search = async ({ text: needle, isBackwards, isFresh }: SearchParams): Promise<void> => {
    latestRef.current += 1;
    const request = latestRef.current;
    try {
      if (isFresh) {
        await model.clearFind();
      }
      const found = await model.find({ text: needle, isBackwards });
      if (request === latestRef.current) {
        setOutcome(found.isFound ? 'found' : 'missing');
        setPosition({ count: found.count, index: found.index });
      }
    } catch {
      if (request === latestRef.current) {
        setOutcome('failed');
        setPosition(NO_POSITION);
      }
    }
  };

  const close = (): void => {
    latestRef.current += 1;
    setIsOpen(false);
    setText('');
    setOutcome('idle');
    setPosition(NO_POSITION);
    model.clearFind().catch((failure: unknown) => model.showError({ error: failure }));
  };

  useEscapeLayer(close, isOpen);

  return {
    focusStep,
    isOpen,
    text,
    outcome,
    position,
    open: () => {
      setIsOpen(true);
      setFocusStep((step) => step + 1);
    },
    type: ({ text: next }) => {
      setText(next);
      if (next === '') {
        latestRef.current += 1;
        setOutcome('idle');
        setPosition(NO_POSITION);
        model.clearFind().catch((failure: unknown) => model.showError({ error: failure }));
        return;
      }
      void search({ text: next, isBackwards: false, isFresh: true });
    },
    walk: ({ isBackwards }) => {
      if (text === '') {
        return;
      }
      void search({ text, isBackwards, isFresh: false });
    },
    close,
  };
};
