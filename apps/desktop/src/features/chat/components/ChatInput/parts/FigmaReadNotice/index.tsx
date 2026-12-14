import type { SessionId } from '@goodboy/types';
import { Button, Notice } from '@goodboy/ui';
import { useFigmaReadNotice } from '../../hooks/useFigmaReadNotice';

type Props = {
  readonly sessionId: SessionId;
};

export const FigmaReadNotice = ({ sessionId }: Props) => {
  const notice = useFigmaReadNotice({ sessionId });
  if (notice.kind === 'none') {
    return null;
  }
  if (notice.kind === 'reading') {
    return (
      <div className="w-full" data-testid="figma-read-notice">
        <Notice tone="info" placement="inline" role="status" title="Reading the Figma frame." />
      </div>
    );
  }
  return (
    <div className="w-full" data-testid="figma-read-notice">
      <Notice
        tone="warning"
        placement="inline"
        role="alert"
        title={notice.text}
        actions={
          <Button size="sm" variant="secondary" onClick={notice.action.run}>
            {notice.action.label}
          </Button>
        }
      />
    </div>
  );
};
