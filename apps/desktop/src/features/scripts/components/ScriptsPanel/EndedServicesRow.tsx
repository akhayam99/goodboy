import { Button, Notice } from '@goodboy/ui';
import type { EndedServices } from '../../hooks/useServiceStarts';

type Props = EndedServices;

export const EndedServicesRow = ({ count, onStart, onDismiss }: Props) => (
  <Notice
    tone="info"
    placement="inline"
    role="status"
    title={count === 1 ? 'Start the service again' : `Start ${count} services again`}
    actions={
      <div className="flex items-center gap-tight">
        <Button variant="secondary" size="sm" onClick={onStart}>
          Start
        </Button>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
      </div>
    }
  />
);
