import { useAppStore } from '../../../store';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { FindSession } from './FindSession';

export const FindInViewController = () => {
  const viewFind = useAppStore((state) => state.viewFind ?? null);
  const stepViewFind = useAppStore((state) => state.stepViewFind);

  const isFinding = viewFind !== null;
  useShortcut('find.next', () => stepViewFind({ delta: 1 }), isFinding);
  useShortcut('find.previous', () => stepViewFind({ delta: -1 }), isFinding);

  if (viewFind === null) {
    return null;
  }
  return <FindSession key={viewFind.startedAt} viewFind={viewFind} />;
};
