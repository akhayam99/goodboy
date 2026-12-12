import { Button, StatusDot } from '@goodboy/ui';
import { openReportSheet } from '../../bug-report/openReportSheet';
import { openChangelogStudio } from '../../changelog/openChangelogStudio';
import { openSettings } from '../../settings/openSettings';
import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';
import { NAMES } from '../../../shared/utils/names';
import { useHelpMark } from '../hooks/useHelpMark';

type Props = {
  readonly chapterId: string;
};

export const HelpFoot = ({ chapterId }: Props) => {
  const { hasUnseenRelease, hasDraft } = useHelpMark();
  return (
    <div className="flex flex-wrap items-center gap-tight">
      <Button variant="quiet" size="sm" onClick={() => openGuideChapter({ id: chapterId })}>
        Open the full guide
      </Button>
      <Button
        variant="quiet"
        size="sm"
        aria-label={hasUnseenRelease ? `${NAMES.whatsNew}, new release notes` : undefined}
        onClick={openChangelogStudio}
      >
        {NAMES.whatsNew}
        {hasUnseenRelease ? <StatusDot tone="unread" size="sm" /> : null}
      </Button>
      <Button
        variant="quiet"
        size="sm"
        onClick={() => openSettings({ scope: 'app', section: 'shortcuts', door: true })}
      >
        All shortcuts
      </Button>
      <Button
        variant="quiet"
        size="sm"
        data-report-bug=""
        aria-label={hasDraft ? 'Report a bug, draft saved' : undefined}
        onClick={() => openReportSheet()}
      >
        Report a bug
        {hasDraft ? <StatusDot tone="unread" size="sm" /> : null}
      </Button>
    </div>
  );
};
