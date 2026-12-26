import { useEffect, useRef } from 'react';
import type { FileDiff } from '@goodboy/types';
import type { FileSidesLoader } from '../useFileSides';

type Params = {
  readonly file: FileDiff;
  readonly isWhole: boolean;
  readonly load: FileSidesLoader | null;
  readonly expandAll: () => Promise<void>;
};

type Expanded = Pick<FileDiff, 'path' | 'hunks'> & Pick<Params, 'load'>;

export const useExpandWhole = ({ file, isWhole, load, expandAll }: Params): void => {
  const { path, hunks } = file;
  const expanded = useRef<Expanded | null>(null);
  useEffect(() => {
    if (!isWhole) {
      return;
    }
    const last = expanded.current;
    if (last !== null && last.path === path && last.hunks === hunks && last.load === load) {
      return;
    }
    expanded.current = { path, hunks, load };
    void expandAll();
  }, [expandAll, hunks, isWhole, load, path]);
};
