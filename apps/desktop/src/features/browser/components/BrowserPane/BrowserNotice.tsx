import { Button } from '@goodboy/ui';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly notice: string | null;
  readonly onDismiss: () => void;
};

const DISMISS = 'Dismiss';

export const BrowserNotice = ({ notice, onDismiss }: Props) =>
  notice === null ? null : (
    <div className="flex items-center gap-tight px-inset">
      <p role="status" className="min-w-0 flex-1 text-meta text-muted-foreground">
        {notice}
      </p>
      <Button
        variant="ghost"
        size="sm"
        intent={actionIntentOf({ verb: DISMISS })}
        onClick={onDismiss}
      >
        {DISMISS}
      </Button>
    </div>
  );
