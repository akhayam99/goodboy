import { cn, DrawerParkedContext, SkeletonText, useIsDrawerParked } from '@goodboy/ui';
import { Suspense, type ReactNode, type RefObject } from 'react';

type Props = {
  readonly frameRef: RefObject<HTMLElement | null>;
  readonly isOpen: boolean;
  readonly children: ReactNode;
};

export const TeamAsideFrame = ({ frameRef, isOpen, children }: Props) => {
  const isParked = useIsDrawerParked();
  return (
    <DrawerParkedContext value={isParked || !isOpen}>
      <aside
        ref={frameRef}
        tabIndex={-1}
        aria-label="Only you see this"
        className={cn(
          '@container min-h-0 outline-none w-90 shrink-0 flex-col border-l border-border-soft bg-elevated @max-[720px]/team:w-full @max-[720px]/team:border-l-0',
          isOpen ? 'flex' : 'hidden',
        )}
      >
        <Suspense
          fallback={
            <div className="p-default">
              <SkeletonText lines={3} label="Opening your questions" />
            </div>
          }
        >
          {children}
        </Suspense>
      </aside>
    </DrawerParkedContext>
  );
};
