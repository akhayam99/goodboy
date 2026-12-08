import { useState, type ReactNode } from 'react';
import { Button, Markdown, Notice, ScrollFade, Skeleton } from '@goodboy/ui';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { type ExploreEntry } from '../explore';
import type { ExplorePreviewState } from '../../diff/FilesMode/useExplorePreview';
import type { ExplorePreviewKind } from '../previewKindOf';
import { ExplorePathLine } from './ExplorePathLine';
import { SourceView } from '../../../shared/components/SourceView';

export type ExplorePreviewView = 'preview' | 'source';

type Props = {
  readonly entry: ExploreEntry;
  readonly previewState: ExplorePreviewState;
  readonly previewKind: ExplorePreviewKind;
  readonly view: ExplorePreviewView;
  readonly isWrapped: boolean;
  readonly line?: number;
  readonly shouldShowName?: boolean;
};

type SvgParams = {
  readonly text: string;
};

const svgDataUrl = ({ text }: SvgParams): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;

const TRUNCATED_LINE = 'Preview is truncated to 256 KB.';

export const ExplorePreviewPanel = ({
  entry,
  previewState,
  previewKind,
  view,
  isWrapped,
  line,
  shouldShowName = false,
}: Props) => {
  const [isPdfViewerOpen, setIsPdfViewerOpen] = useState(false);

  const renderBody = (): ReactNode => {
    if (previewState.status === 'loading') {
      return (
        <div className="flex flex-col gap-tight px-default pb-default">
          <Skeleton className="h-4 w-3/4 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-11/12 rounded-md" />
          <Skeleton className="h-4 w-9/12 rounded-md" />
        </div>
      );
    }
    if (previewState.status === 'error') {
      return (
        <div className="px-default pb-default">
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title="Couldn't read this file"
            detail={previewState.message}
            actions={
              <Button size="sm" variant="secondary" onClick={previewState.retry}>
                Retry
              </Button>
            }
          />
        </div>
      );
    }
    const { content } = previewState;
    if (content.type === 'text') {
      const isTruncated = content.truncated;
      const truncatedLine = isTruncated ? (
        <p className="text-meta text-muted-foreground">{TRUNCATED_LINE}</p>
      ) : null;
      if (previewKind === 'markdown' && view === 'preview') {
        return (
          <ScrollFade
            className="min-h-0 flex-1"
            viewportClassName="flex flex-col gap-tight px-default pb-default"
            fadeSize={24}
          >
            {truncatedLine}
            <Markdown text={content.text} />
          </ScrollFade>
        );
      }
      if (previewKind === 'svg' && view === 'preview') {
        return (
          <ScrollFade
            className="min-h-0 flex-1"
            viewportClassName="flex flex-col gap-tight px-default pb-default"
            fadeSize={24}
          >
            {truncatedLine}
            <img
              src={svgDataUrl({ text: content.text })}
              alt={entry.name}
              className="max-h-[30rem] w-full rounded-md object-contain ring-1 ring-border-soft"
            />
          </ScrollFade>
        );
      }
      return (
        <>
          {isTruncated ? (
            <p className="px-default pb-2 text-meta text-muted-foreground">{TRUNCATED_LINE}</p>
          ) : null}
          <SourceView text={content.text} path={entry.name} isWrapped={isWrapped} line={line} />
        </>
      );
    }
    if (previewKind === 'image' && content.type === 'dataUrl') {
      return (
        <ScrollFade
          className="min-h-0 flex-1"
          viewportClassName="px-default pb-default"
          fadeSize={24}
        >
          <img
            src={content.url}
            alt={entry.name}
            className="max-h-[30rem] w-full rounded-md object-contain ring-1 ring-border-soft"
          />
        </ScrollFade>
      );
    }
    if (previewKind === 'pdf' && content.type === 'dataUrl') {
      return (
        <div className="flex flex-col items-start gap-tight px-default pb-default">
          <p className="text-meta text-muted-foreground">PDF previews open in a focused viewer.</p>
          <Button size="sm" variant="secondary" onClick={() => setIsPdfViewerOpen(true)}>
            Open PDF preview
          </Button>
          {isPdfViewerOpen ? (
            <ImageLightbox
              media="pdf"
              src={content.url}
              alt={entry.name}
              onClose={() => setIsPdfViewerOpen(false)}
            />
          ) : null}
        </div>
      );
    }
    return (
      <p className="px-default pb-default text-meta text-muted-foreground">
        This file is binary. Open it in the app that owns it.
      </p>
    );
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ExplorePathLine entry={entry} shouldShowName={shouldShowName} />
      {renderBody()}
    </div>
  );
};
