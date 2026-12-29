import { useEffect, useMemo, useRef, useState } from 'react';
import { cn, ScrollFade, appScrollIntoView } from '@goodboy/ui';
import type { ReportArtifact, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { isLongReport } from '../../isLongReport';
import { buildReportOutline } from '../../reportOutline';
import { ArtifactDocument } from '../../../artifacts/components/ArtifactDocument';
import { dropLeadingTitleHeading } from '../../../../shared/utils/dropLeadingTitleHeading';
import { ReportRegenerateBar } from '../ReportRegenerateBar';
import { ReportContentsMenu } from './ReportContentsMenu';
import { ReportOutlineNav } from './ReportOutlineNav';
import { useOutlinePlacement } from './useOutlinePlacement';

type Props = {
  readonly sessionId: SessionId;
  readonly artifact: ReportArtifact;
  readonly headSlot: HTMLElement | null;
};

export const ReportStudio = ({ sessionId, artifact, headSlot }: Props) => {
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const layoutRef = useRef<HTMLDivElement>(null);
  const isOutlineAside = useOutlinePlacement({ containerRef: layoutRef }) === 'aside';
  const text = useMemo(
    () => dropLeadingTitleHeading({ sourceText: artifact.sourceText, title: artifact.title }),
    [artifact.sourceText, artifact.title],
  );
  const outline = useMemo(() => buildReportOutline({ markdown: text }), [text]);
  const author = useAppStore(
    (s) => s.sessionPhaseRuns[sessionId]?.find((agent) => agent.id === artifact.agentId)?.name,
  );

  useEffect(() => {
    setActiveHeadingId(null);
  }, [artifact.id, artifact.sourceText]);

  const scrollToHeading = (id: string) => {
    setActiveHeadingId(id);
    const position = outline.findIndex((candidate) => candidate.id === id);
    if (position < 0 || bodyRef.current === null) {
      return;
    }
    const heading = bodyRef.current
      .querySelectorAll('.print-body h1, .print-body h2, .print-body h3')
      .item(position);
    appScrollIntoView({ element: heading, block: 'start' });
  };

  const hasOutline = isLongReport({ outline, text });

  return (
    <div
      ref={layoutRef}
      data-testid="report-studio"
      className={cn('flex min-w-0', hasOutline && isOutlineAside ? 'gap-section' : 'flex-col')}
    >
      {hasOutline && isOutlineAside ? (
        <aside
          aria-label="Report outline"
          data-testid="report-outline-rail"
          className="sticky top-0 flex max-h-[60vh] w-45 shrink-0 flex-col self-start"
        >
          <ScrollFade className="min-h-0 flex-1">
            <ReportOutlineNav
              entries={outline}
              activeId={activeHeadingId}
              showHeader
              onSelect={scrollToHeading}
            />
          </ScrollFade>
        </aside>
      ) : null}
      <div ref={bodyRef} className="flex min-w-0 flex-1 flex-col gap-default">
        <ReportRegenerateBar sessionId={sessionId} artifact={artifact} headSlot={headSlot} />
        <div className="print-sheet" data-medium="screen">
          <ArtifactDocument
            artifact={artifact}
            medium="screen"
            author={author}
            contents={
              hasOutline && !isOutlineAside ? (
                <ReportContentsMenu
                  entries={outline}
                  activeId={activeHeadingId}
                  onSelect={scrollToHeading}
                />
              ) : null
            }
          />
        </div>
      </div>
    </div>
  );
};
