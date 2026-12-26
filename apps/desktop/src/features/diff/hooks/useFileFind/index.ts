import { useCallback, useMemo, useState } from 'react';

const SHOWN_FROM_FILES = 13;

type Choice = 'none' | 'open' | 'closed';

type Params = {
  readonly fileCount: number;
  readonly query: string;
};

export type FileFind = {
  readonly isShown: boolean;
  readonly isByHand: boolean;
  readonly open: () => void;
  readonly close: () => void;
};

export const useFileFind = ({ fileCount, query }: Params): FileFind => {
  const [choice, setChoice] = useState<Choice>('none');
  const open = useCallback(() => setChoice('open'), []);
  const close = useCallback(() => setChoice('closed'), []);
  const isShown =
    query !== '' || choice === 'open' || (choice === 'none' && fileCount >= SHOWN_FROM_FILES);
  return useMemo(
    () => ({ isShown, isByHand: choice === 'open', open, close }),
    [choice, close, isShown, open],
  );
};
