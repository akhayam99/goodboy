import { Suspense, lazy, type ReactNode, type RefObject } from 'react';
import { cn } from '@goodboy/ui';

const PromptPreview = lazy(() =>
  import('./PromptPreview').then((module) => ({ default: module.PromptPreview })),
);

export type PromptFieldFold = {
  readonly isFolded: boolean;
  readonly action: ReactNode;
};

type Preview = {
  readonly text: string;
  readonly minHeight: number;
};

type Props = {
  readonly bodyRef: RefObject<HTMLDivElement | null>;
  readonly preview: Preview | null;
  readonly fold: PromptFieldFold | undefined;
  readonly children: ReactNode;
};

export const PromptFieldBody = ({ bodyRef, preview, fold, children }: Props) => {
  const isFolded = fold?.isFolded === true;
  return (
    <div className={cn('min-w-0', isFolded && 'flex items-center gap-tight pr-2')}>
      <div ref={bodyRef} className={cn('min-w-0 flex-1', isFolded && 'flex')}>
        {preview === null ? (
          children
        ) : (
          <Suspense fallback={<div style={{ minHeight: preview.minHeight }} />}>
            <PromptPreview text={preview.text} minHeight={preview.minHeight} />
          </Suspense>
        )}
      </div>
      {isFolded ? fold.action : null}
    </div>
  );
};
