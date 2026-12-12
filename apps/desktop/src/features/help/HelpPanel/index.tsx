import { useState } from 'react';
import { DrawerFrame } from '@goodboy/ui';
import { CircleHelp } from '@goodboy/ui/icons';
import { RailSearch } from '../../../shared/components/RailSearch';
import { GUIDE_PAGES } from '../../../shared/navigation/guidePages';
import { selectColumnPlace } from '../../../shared/navigation/selectColumnPlace';
import { useAppStore } from '../../../store';
import { resolveGuideChapter } from '../../settings/components/GuideStudio/resolveGuideChapter';
import { helpPageOf } from '../helpPageOf';
import { HelpFoot } from './HelpFoot';
import { HelpPageBody } from './HelpPageBody';
import { HelpResults } from './HelpResults';

export const HelpPanel = () => {
  const place = useAppStore((state) => selectColumnPlace({ state }));
  const studio = useAppStore((state) => state.appStudio);
  const closeHelp = useAppStore((state) => state.closeHelp);
  const [query, setQuery] = useState('');
  const page = helpPageOf({ place, studio });
  const chapterId = page === null ? null : GUIDE_PAGES[page].chapterId;
  return (
    <DrawerFrame
      title={page === null ? 'Help' : `Help, ${GUIDE_PAGES[page].name}`}
      icon={CircleHelp}
      onClose={closeHelp}
    >
      <div className="flex flex-col gap-default">
        <RailSearch label="Search help" value={query} onChange={setQuery} />
        {query.trim() === '' ? (
          <HelpPageBody place={place} page={page} />
        ) : (
          <HelpResults query={query} />
        )}
        <HelpFoot chapterId={resolveGuideChapter({ id: chapterId }).id} />
      </div>
    </DrawerFrame>
  );
};
