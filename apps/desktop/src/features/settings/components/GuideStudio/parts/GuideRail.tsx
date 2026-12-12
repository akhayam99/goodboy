import type { ReactNode } from 'react';
import { Eyebrow, ScrollFade, SelectableRow } from '@goodboy/ui';
import { GUIDE_CHAPTERS, GUIDE_GROUP_LABEL, GUIDE_GROUP_ORDER } from '../../../guide/guideChapters';

type Props = {
  readonly chapterId: string;
  readonly header: ReactNode;
  readonly results: ReactNode | null;
  readonly footer: ReactNode;
  readonly onOpenChapter: (id: string) => void;
};

export const GuideRail = ({ chapterId, header, results, footer, onOpenChapter }: Props) => (
  <nav aria-label="Guide chapters" className="flex min-h-0 flex-1 flex-col gap-tight">
    {header}
    <ScrollFade className="min-h-0 flex-1" fadeSize={24}>
      <div className="flex flex-col gap-section px-3 pb-section">
        {results ??
          GUIDE_GROUP_ORDER.map((group) => (
            <div key={group} className="flex flex-col gap-tight">
              <Eyebrow label={GUIDE_GROUP_LABEL[group]} className="px-2 py-1" />
              {GUIDE_CHAPTERS.filter((chapter) => chapter.group === group).map((chapter) => {
                const isActive = chapter.id === chapterId;
                return (
                  <SelectableRow
                    key={chapter.id}
                    selected={isActive}
                    ariaCurrent={isActive ? 'true' : undefined}
                    onClick={() => onOpenChapter(chapter.id)}
                    className="items-center px-2 py-1 text-ui"
                  >
                    <span className="min-w-0 flex-1 truncate">{chapter.title}</span>
                  </SelectableRow>
                );
              })}
            </div>
          ))}
        {results === null ? footer : null}
      </div>
    </ScrollFade>
  </nav>
);
