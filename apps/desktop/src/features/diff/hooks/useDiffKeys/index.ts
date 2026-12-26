import { useCallback, useMemo } from 'react';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { nextFileOf } from '../../lib/nextFileOf';
import { stepPath } from '../../lib/fileOrder';
import type { ReviewState } from '../useReviewState';

type DiffKeysReview = Pick<ReviewState, 'tree' | 'activePath' | 'jumpTo' | 'stepTo' | 'viewed'>;

type Params = {
  readonly enabled: boolean;
  readonly isReading: boolean;
  readonly isReadOnly: boolean;
  readonly review: DiffKeysReview;
  readonly onNext: () => void;
  readonly onFocusTree: () => void;
  readonly onFocusFilter: () => void;
};

export const useDiffKeys = ({
  enabled,
  isReading,
  isReadOnly,
  review,
  onNext,
  onFocusTree,
  onFocusFilter,
}: Params): void => {
  const { tree, activePath, jumpTo, stepTo, viewed } = review;
  const order = useMemo(() => tree.files.map((file) => file.path), [tree.files]);

  const move = useCallback(
    (delta: 1 | -1) => {
      const target = stepPath({
        order,
        from: activePath,
        delta,
        accepts: () => true,
      });
      if (target !== null) {
        stepTo(target);
      }
    },
    [activePath, order, stepTo],
  );

  const markViewed = useCallback(() => {
    if (isReading) {
      return;
    }
    const current = tree.files.find((file) => file.path === activePath);
    if (current !== undefined && !isReadOnly && viewed.stateOf(current) !== 'viewed') {
      viewed.onToggle(current, true);
    }
    const target = nextFileOf({ files: tree.files, stateOf: viewed.stateOf, active: activePath });
    if (target !== null) {
      jumpTo(target);
    }
  }, [activePath, isReadOnly, isReading, jumpTo, tree.files, viewed]);

  const down = useCallback(() => move(1), [move]);
  const up = useCallback(() => move(-1), [move]);

  useShortcut('diff.fileDown', down, enabled);
  useShortcut('diff.fileUp', up, enabled);
  useShortcut('diff.markViewed', markViewed, enabled);
  useShortcut('diff.nextUnviewed', onNext, enabled);
  useShortcut('diff.focusTree', onFocusTree, enabled);
  useShortcut('diff.focusFilter', onFocusFilter, enabled);
};
