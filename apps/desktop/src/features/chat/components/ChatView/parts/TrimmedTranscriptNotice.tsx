import { Button, Notice } from '@goodboy/ui';
import { openSettings } from '../../../../settings/openSettings';

type Props = {
  readonly title: string;
};

export const TrimmedTranscriptNotice = ({ title }: Props) => (
  <Notice
    tone="info"
    placement="transcript"
    title={title}
    body="It was deleted to save space."
    actions={
      <Button
        variant="ghost"
        size="sm"
        onClick={() => openSettings({ scope: 'app', section: 'storage', row: 'transcript-period' })}
      >
        Open Storage
      </Button>
    }
  />
);
