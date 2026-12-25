import { SquareArrowOutUpRight, TriangleAlert } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';

type Props = {
  readonly onCheck: () => void;
};

export const GhMissingNotice = ({ onCheck }: Props) => (
  <p className="flex items-center gap-2 text-meta text-warning">
    <TriangleAlert size={ICON_SIZE.row} aria-hidden className="shrink-0" />
    <span>
      Goodboy talks to GitHub through gh, and this Mac has none. A token needs it too.{' '}
      <a
        href="https://cli.github.com"
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground"
      >
        Install gh <SquareArrowOutUpRight size={ICON_SIZE.mark} aria-hidden />
      </a>
    </span>
    <Button size="xs" variant="quiet" onClick={onCheck}>
      Check again
    </Button>
  </p>
);
