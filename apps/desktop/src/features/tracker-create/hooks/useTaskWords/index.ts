import { useCallback, useEffect, useRef, useState } from 'react';
import { taskDraftOf } from '../../taskDraftOf';
import { taskTitleOf } from '../../taskTitleOf';
import type { TaskSource } from '../../trackerCreateTypes';

type Params = {
  readonly source: TaskSource;
};

type SetParams = {
  readonly text: string;
};

export type TaskWordsState = {
  readonly title: string;
  readonly text: string;
  readonly isTyped: boolean;
  readonly isWriting: boolean;
  readonly readerLabel: string | null;
  readonly error: string | null;
  readonly setTitle: (params: SetParams) => void;
  readonly setText: (params: SetParams) => void;
  readonly retry: () => void;
};

export const useTaskWords = ({ source }: Params): TaskWordsState => {
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [typedText, setTypedText] = useState<string | null>(null);
  const [drafted, setDrafted] = useState({ title: '', text: '' });
  const [isWriting, setIsWriting] = useState(true);
  const [readerLabel, setReaderLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const sourceRef = useRef(source);
  const isOwn = (typedTitle ?? '').trim() !== '' && (typedText ?? '').trim() !== '';
  const isOwnRef = useRef(isOwn);
  isOwnRef.current = isOwn;

  useEffect(() => {
    let isLate = false;
    const { analysis = '' } = sourceRef.current;
    const withAnalysis = ({ text }: SetParams): string =>
      [text, analysis].filter((part) => part !== '').join('\n\n');
    setIsWriting(true);
    setError(null);
    void taskDraftOf({
      source: sourceRef.current,
      onReader: ({ label }) => {
        if (!isLate) {
          setReaderLabel(label);
        }
      },
      shouldStop: () => isLate || isOwnRef.current,
    })
      .catch(() => ({ isOk: false, message: 'No provider could write this.' }) as const)
      .then((written) => {
        if (isLate) {
          return;
        }
        setIsWriting(false);
        if (isOwnRef.current) {
          setReaderLabel(null);
          return;
        }
        if (written.isOk) {
          setDrafted({ title: written.title, text: withAnalysis({ text: written.text }) });
          setReaderLabel(written.readBy.label);
          return;
        }
        setReaderLabel(null);
        setError(written.message);
        setDrafted({
          title: taskTitleOf({ text: sourceRef.current.title }),
          text: withAnalysis({ text: '' }),
        });
      });
    return () => {
      isLate = true;
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((count) => count + 1), []);

  return {
    title: typedTitle ?? drafted.title,
    text: typedText ?? drafted.text,
    isTyped: typedTitle !== null || typedText !== null,
    isWriting: isWriting && !isOwn,
    readerLabel: isWriting && isOwn ? null : readerLabel,
    error,
    setTitle: ({ text }) => setTypedTitle(text.replace(/[\r\n]+/g, ' ')),
    setText: ({ text }) => setTypedText(text),
    retry,
  };
};
