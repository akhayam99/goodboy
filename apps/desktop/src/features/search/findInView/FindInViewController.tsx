import { useAppStore } from '../../../store';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { FindSession } from './FindSession';

export const FindInViewController = () => {
  const viewFind = useAppStore((state) => state.viewFind ?? null);
  const hasLastSearch = useAppStore((state) => (state.lastSearchText ?? '').trim().length > 0);
  const stepViewFind = useAppStore((state) => state.stepViewFind);
  const canStep = viewFind !== null || hasLastSearch;

  useShortcut('find.next', () => stepViewFind({ delta: 1 }), canStep);
  useShortcut('find.previous', () => stepViewFind({ delta: -1 }), canStep);

  if (viewFind === null) {
    return null;
  }
  return <FindSession key={viewFind.startedAt} viewFind={viewFind} />;
};
