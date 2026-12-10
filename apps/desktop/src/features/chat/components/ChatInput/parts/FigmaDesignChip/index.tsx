import { Link2, X } from '@goodboy/ui/icons';
import { Chip, FieldError, ICON_SIZE, IconButton } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useSessionFigmaFrame } from '../../hooks/useSessionFigmaFrame';
import { useLinkFigmaFrame } from '../../hooks/useLinkFigmaFrame';

type Props = {
  readonly sessionId: SessionId;
};

const UNLINK_ERROR_ID = 'figma-design-unlink-error';

export const FigmaDesignChip = ({ sessionId }: Props) => {
  const url = useSessionFigmaFrame({ sessionId });
  const { error, isBusy, unlink } = useLinkFigmaFrame({ sessionId });
  if (url === null) {
    return null;
  }
  return (
    <span className="flex min-w-0 max-w-full shrink flex-col gap-tight">
      <Chip
        as="span"
        kind="reference"
        tone="neutral"
        emphasis="subtle"
        bordered={false}
        className="min-w-0 max-w-full shrink font-normal"
        testId="figma-design-chip"
        title="Linked to this session. Sending a message keeps it."
        icon={<Link2 size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
        label="Figma design"
        trailing={
          <IconButton
            icon={X}
            size="xs"
            iconSize={ICON_SIZE.mark}
            label="Unlink the Figma design from this session"
            disabled={isBusy}
            onClick={() => void unlink()}
          />
        }
      />
      <FieldError id={UNLINK_ERROR_ID} error={error} />
    </span>
  );
};
