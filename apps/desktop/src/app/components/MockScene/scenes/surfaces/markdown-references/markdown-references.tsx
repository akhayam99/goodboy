import type { ComponentType } from 'react';
import { MarkdownReferencesScene } from './MarkdownReferencesScene';

export const U31_MARKDOWN_REFERENCES_SCENES = {
  'u31-markdown-references': () => <MarkdownReferencesScene />,
} satisfies Readonly<Record<string, ComponentType>>;
