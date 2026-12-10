import { Suspense, lazy, type ReactNode, type RefObject } from 'react';
import type { PromptTab } from './usePromptTabs';

const PromptPreview = lazy(() =>
  import('./PromptPreview').then((module) => ({ default: module.PromptPreview })),
);

type Props = {
  readonly tab: PromptTab;
  readonly previewText: string;
  readonly previewHeight: number;
  readonly bodyRef: RefObject<HTMLDivElement | null>;
  readonly children: ReactNode;
};

export const PromptFieldBody = ({ tab, previewText, previewHeight, bodyRef, children }: Props) => (
  <div ref={bodyRef} className="min-w-0">
    {tab === 'write' ? (
      children
    ) : (
      <Suspense fallback={<div style={{ minHeight: previewHeight }} />}>
        <PromptPreview text={previewText} minHeight={previewHeight} />
      </Suspense>
    )}
  </div>
);
