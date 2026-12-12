import { createContext, type ReactNode } from 'react';
import type { StableReference } from './stableReference';

export type MarkdownReferences = {
  readonly renderReference: ({ kind, id, label }: StableReference) => ReactNode;
};

export const MarkdownReferenceContext = createContext<MarkdownReferences | null>(null);
