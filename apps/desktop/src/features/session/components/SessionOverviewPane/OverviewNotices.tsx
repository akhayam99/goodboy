import type { Session } from '@goodboy/types';
import { LapPublishNotice } from './ProjectMountRows/LapPublishNotice';
import { MountNotices } from './MountNotices';
import type { OverviewNoticesView } from './useOverviewNotices';

type Props = {
  readonly session: Session;
  readonly view: OverviewNoticesView;
};

export const OverviewNotices = ({ session, view }: Props) => {
  const sessionId = session.id;
  const askingMountIds = new Set(view.notices.map((notice) => notice.mountId));

  return (
    <div data-overview-notices="" className="flex min-w-0 flex-col gap-1 empty:hidden">
      {view.isPublishShown && view.lapProject !== null && view.lapStage !== null ? (
        <LapPublishNotice sessionId={sessionId} project={view.lapProject} stage={view.lapStage} />
      ) : null}
      {view.rows
        .filter((row) => askingMountIds.has(row.mountId))
        .map((row) => (
          <MountNotices
            key={row.mountId}
            sessionId={sessionId}
            row={row}
            status={view.statusOf({ row })}
            foreign={view.foreignOf({ mountId: row.mountId })}
            isMismatchDismissed={view.isDismissed({ row })}
            onDismissMismatch={() => view.dismiss({ row })}
          />
        ))}
    </div>
  );
};
