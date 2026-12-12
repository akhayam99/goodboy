import { Button } from '@goodboy/ui';
import { openReportSheet } from '../../bug-report/openReportSheet';
import { openChangelogStudio } from '../../changelog/openChangelogStudio';
import { openSettings } from '../../settings/openSettings';
import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';
import { NAMES } from '../../../shared/utils/names';

type Props = {
  readonly chapterId: string;
};

export const HelpFoot = ({ chapterId }: Props) => (
  <div className="flex flex-wrap items-center gap-tight">
    <Button variant="quiet" size="sm" onClick={() => openGuideChapter({ id: chapterId })}>
      Open the full guide
    </Button>
    <Button variant="quiet" size="sm" onClick={openChangelogStudio}>
      {NAMES.whatsNew}
    </Button>
    <Button
      variant="quiet"
      size="sm"
      onClick={() => openSettings({ scope: 'app', section: 'shortcuts', door: true })}
    >
      All shortcuts
    </Button>
    <Button variant="quiet" size="sm" data-report-bug="" onClick={() => openReportSheet()}>
      Report a bug
    </Button>
  </div>
);
