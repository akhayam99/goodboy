import { Suspense, type ReactNode } from 'react';
import { MarkdownReferenceContext, type MarkdownReferences } from '@goodboy/ui/markdown-references';
import { lazyNamed } from '../../../shared/lib/lazyNamed';

type Props = {
  readonly children: ReactNode;
};

const ReferenceChip = lazyNamed({
  load: () => import('./ReferenceChip'),
  pick: ({ ReferenceChip: chip }) => chip,
});

const REFERENCES: MarkdownReferences = {
  renderReference: ({ kind, id, label }) => (
    <Suspense fallback={label}>
      <ReferenceChip kind={kind} id={id} label={label} />
    </Suspense>
  ),
};

export const MarkdownReferenceProvider = ({ children }: Props) => (
  <MarkdownReferenceContext.Provider value={REFERENCES}>
    {children}
  </MarkdownReferenceContext.Provider>
);
