import { Button, ICON_SIZE } from '@goodboy/ui';
import { Lock } from '@goodboy/ui/icons';

type Props = {
  readonly isPrivate: boolean;
  readonly onShow?: () => void;
};

export const MailClosedPanel = ({ isPrivate, onShow }: Props) => (
  <div className="flex min-w-0 items-center gap-default rounded-lg bg-subtle p-default">
    {isPrivate ? (
      <Lock size={ICON_SIZE.hero} aria-hidden className="shrink-0 text-muted-foreground" />
    ) : null}
    <div className="flex min-w-0 flex-1 flex-col">
      <h3 className="text-heading text-foreground">
        {isPrivate ? 'This mail holds a code' : 'The text is closed'}
      </h3>
      <span className="text-meta text-muted-foreground">
        {isPrivate
          ? 'Goodboy keeps it closed, and no agent can read it.'
          : 'It asks for your details. Links stay off, also when you open it.'}
      </span>
    </div>
    {onShow === undefined ? null : (
      <Button variant="secondary" onClick={onShow}>
        Show text
      </Button>
    )}
  </div>
);
