import { Band, EmptyLine, IconButton, ScrollFade, Tooltip, useEscapeLayer } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../../../../../store/store';
import { useNow } from '../../../../../../../shared/hooks/useNow';
import { formatAge } from '../../../../../../../shared/utils/time/formatAge';
import { formatDateTime } from '../../../../../../../shared/utils/time/formatDateTime';
import { STANDING_WORD } from '../../../../../standingWord';

type Props = {
  readonly providerId: ProviderId;
  readonly label: string;
  readonly onClose: () => void;
};

type ReasonParams = {
  readonly reason: string;
  readonly label: string;
};

const reasonInWords = ({ reason, label }: ReasonParams): string => {
  if (reason.includes('timeout') || reason.includes('timed out')) {
    return 'Sign-in check timed out';
  }
  if (reason === 'a run was accepted') {
    return `${label} accepted a run`;
  }
  if (reason.includes('three runs refused')) {
    return `${label} refused three runs; using another provider`;
  }
  if (reason === 'probe confirmed') {
    return 'Signed in';
  }
  if (reason === 'probe answered again') {
    return 'Sign-in check answered again';
  }
  if (reason === 'binary not found') {
    return 'CLI not found';
  }
  if (reason === 'not logged in' || reason === 'not logged in twice') {
    return 'Signed out';
  }
  return reason.charAt(0).toUpperCase() + reason.slice(1).replaceAll('_', ' ');
};

export const ConnectionHistory = ({ providerId, label, onClose }: Props) => {
  const events = useAppStore((state) => state.providerHealth[providerId].events);
  const now = useNow(30_000);
  useEscapeLayer(onClose);
  return (
    <Band
      variant="card"
      label="History"
      ariaLabel={`${label} connection history`}
      action={<IconButton icon={X} label="Hide history" onClick={onClose} />}
    >
      {events.length === 0 ? (
        <EmptyLine>Nothing yet.</EmptyLine>
      ) : (
        <ScrollFade className="max-h-80">
          <ol className="flex flex-col gap-tight">
            {events
              .slice(-20)
              .reverse()
              .map((event, index) => (
                <li key={`${event.at}-${index}`} className="flex flex-col gap-1 text-meta">
                  <div className="flex items-center justify-between gap-tight text-muted-foreground">
                    <span>
                      {STANDING_WORD[event.from]} → {STANDING_WORD[event.to]}
                    </span>
                    <Tooltip content={formatDateTime({ at: event.at, hasYear: true })}>
                      <time
                        dateTime={new Date(event.at).toISOString()}
                        tabIndex={0}
                        className="shrink-0 tabular-nums"
                      >
                        {formatAge({ from: event.at, now })}
                      </time>
                    </Tooltip>
                  </div>
                  <span className="text-foreground">
                    {reasonInWords({ reason: event.reason, label })}
                  </span>
                </li>
              ))}
          </ol>
        </ScrollFade>
      )}
    </Band>
  );
};
