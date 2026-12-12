import { useContext } from 'react';
import { MarkdownReferenceContext } from './markdownReferenceContext';
import type { StableReference } from './stableReference';

type Props = {
  readonly reference: StableReference;
};

export const MarkdownReference = ({ reference }: Props) => {
  const references = useContext(MarkdownReferenceContext);
  return references === null ? reference.label : references.renderReference(reference);
};
