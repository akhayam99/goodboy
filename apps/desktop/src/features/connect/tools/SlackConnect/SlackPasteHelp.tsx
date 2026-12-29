import { Button } from '@goodboy/ui';
import { SlackTokenPicture } from './SlackTokenPicture';

type Props = {
  readonly onPublicOnly: () => void;
};

export const SlackPasteHelp = ({ onPublicOnly }: Props) => (
  <div className="flex w-full min-w-0 flex-col gap-tight">
    <p className="text-ui text-foreground">
      In Slack press Install to Workspace, then copy this row.
    </p>
    <SlackTokenPicture />
    <p className="text-meta text-muted-foreground">
      If Slack asks for approval, your admin has to say yes.{' '}
      <Button variant="word" size="word" onClick={onPublicOnly}>
        Public channels only
      </Button>
    </p>
  </div>
);
