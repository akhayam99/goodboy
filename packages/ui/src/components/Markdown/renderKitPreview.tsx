import type { ReactNode } from 'react';
import type { KitEntry } from './parseMarkdown';
import { PREVIEW_LINE_CLASS } from './previewLineClass';

type KitPreviewParams = {
  readonly key: string;
  readonly entries: ReadonlyArray<KitEntry>;
};

export const renderKitPreview = ({ key, entries }: KitPreviewParams): ReactNode => (
  <div key={key} className={PREVIEW_LINE_CLASS}>
    {entries
      .map((entry) => (entry.label.length > 0 ? `${entry.label}: ${entry.value}` : entry.value))
      .join(' · ')}
  </div>
);
