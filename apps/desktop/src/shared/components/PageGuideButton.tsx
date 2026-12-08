import { CircleHelp } from '@goodboy/ui/icons';
import { IconButton } from '@goodboy/ui';
import { GUIDE_PAGES, type GuidePageId } from '../navigation/guidePages';
import { openGuideChapter } from '../../features/settings/openGuideChapter';

type Props = {
  readonly place: GuidePageId;
};

export const PageGuideButton = ({ place }: Props) => {
  const { chapterId, name } = GUIDE_PAGES[place];
  return (
    <IconButton
      icon={CircleHelp}
      label={`About ${name}`}
      size="sm"
      variant="ghost"
      onClick={() => openGuideChapter({ id: chapterId })}
    />
  );
};
