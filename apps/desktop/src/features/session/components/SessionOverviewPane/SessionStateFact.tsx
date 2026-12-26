import { cn, ICON_SIZE, Tooltip, tintClasses } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { cachedStageInfoOf } from '../../../../store/slices/session-view/cachedStageInfoOf';
import { describeSessionStage } from '../../session-stage';

type Props = {
  readonly session: Session;
};

export const SessionStateFact = ({ session }: Props) => {
  const info = useAppStore((state) => cachedStageInfoOf({ state, session }));
  const { icon: Icon, label, reason, tone } = describeSessionStage(info);
  return (
    <Tooltip content={reason}>
      <span
        data-session-state={info.stage}
        className={cn(
          'flex shrink-0 items-center gap-1',
          tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).text,
        )}
      >
        <Icon size={ICON_SIZE.control} aria-hidden />
        {`${label.charAt(0).toUpperCase()}${label.slice(1)}`}
      </span>
    </Tooltip>
  );
};
