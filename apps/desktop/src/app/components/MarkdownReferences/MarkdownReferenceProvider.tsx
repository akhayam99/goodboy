import type { ReactNode } from 'react';
import { MarkdownReferenceContext, type MarkdownReferences } from '@goodboy/ui/markdown-references';
import { ReferenceChip } from './ReferenceChip';

type Props = {
  readonly children: ReactNode;
};

const REFERENCES: MarkdownReferences = {
  renderReference: ({ kind, id, label }) => <ReferenceChip kind={kind} id={id} label={label} />,
};

export const MarkdownReferenceProvider = ({ children }: Props) => (
  <MarkdownReferenceContext.Provider value={REFERENCES}>
    {children}
  </MarkdownReferenceContext.Provider>
);
