import { Button, StatusDot } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { alertTextOf } from '../../alertTextOf';
import type { MonitorItem } from '../../monitorItem';
import type { MonitoringAlert } from '../../monitoringAlertsOf';

type Props = {
  readonly alert: MonitoringAlert;
  readonly item: MonitorItem | null;
  readonly where: string | null;
  readonly onShow: () => void;
  readonly onStop: () => void;
};

export const AttentionLine = ({ alert, item, where, onShow, onStop }: Props) => (
  <div
    role="status"
    data-attention={alert.kind}
    className="flex min-h-8 items-center justify-between gap-tight px-2 text-meta"
  >
    <span className="flex min-w-0 items-center gap-tight">
      <StatusDot tone="warning" size="md" />
      <span className="min-w-0 truncate text-foreground">{alertTextOf({ alert, where })}</span>
    </span>
    <span className="flex shrink-0 items-center gap-tight">
      <Button size="xs" variant="ghost" onClick={onShow}>
        Show
      </Button>
      {item === null || item.kind === 'agent' ? null : (
        <Button
          size="xs"
          {...actionButtonLookOf({ verb: 'Stop it', variant: 'secondary' })}
          onClick={onStop}
        >
          Stop it
        </Button>
      )}
    </span>
  </div>
);
