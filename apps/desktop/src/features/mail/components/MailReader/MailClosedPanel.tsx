import { Button, ICON_SIZE } from '@goodboy/ui';
import { Lock } from '@goodboy/ui/icons';

type Props = {
  readonly isPrivate: boolean;
  readonly isUnsigned: boolean;
  readonly onShow: () => void;
};

const NOTES = {
  private: 'No agent can read it.',
  unsigned: 'Its signature failed. Links stay off, also when you open it.',
  imitation: 'It asks for your details. Links stay off, also when you open it.',
} as const;

export const MailClosedPanel = ({ isPrivate, isUnsigned, onShow }: Props) => (
  <div className="flex min-w-0 items-center gap-default rounded-lg bg-subtle p-default">
    {isPrivate ? (
      <Lock size={ICON_SIZE.hero} aria-hidden className="shrink-0 text-muted-foreground" />
    ) : null}
    <div className="flex min-w-0 flex-1 flex-col">
      <h3 className="text-heading text-foreground">
        {isPrivate ? 'This mail holds a code' : 'The text is closed'}
      </h3>
      <span className="text-meta text-muted-foreground">
        {NOTES[isPrivate ? 'private' : isUnsigned ? 'unsigned' : 'imitation']}
      </span>
    </div>
    <Button variant="secondary" onClick={onShow}>
      Show text
    </Button>
  </div>
);
