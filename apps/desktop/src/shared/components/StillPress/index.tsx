import { useRef, type ReactNode } from 'react';
import { PRESS_AGAIN } from '@goodboy/ui';
import { useStillPress } from '../../hooks/useStillPress';

type Props = {
  readonly children: ReactNode;
};

export const StillPress = ({ children }: Props) => {
  const rootRef = useRef<HTMLDivElement>(null);
  useStillPress({ rootRef, rootKey: 'root' });
  return (
    <div ref={rootRef} className={PRESS_AGAIN}>
      {children}
    </div>
  );
};
