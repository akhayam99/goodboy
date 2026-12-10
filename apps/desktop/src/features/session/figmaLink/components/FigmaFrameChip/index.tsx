import { Link2, X } from '@goodboy/ui/icons';
import { AnchoredPopover, Chip, FieldError, ICON_SIZE, IconButton, useDropdown } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useSessionFigmaFrame } from '../../hooks/useSessionFigmaFrame';
import { FigmaFramePasteForm } from './FigmaFramePasteForm';
import { useLinkFigmaFrame } from '../../hooks/useLinkFigmaFrame';

type Props = {
  readonly sessionId: SessionId;
};

type NodeParams = {
  readonly url: string;
};

const UNLINK_ERROR_ID = 'figma-frame-unlink-error';

const nodeLabelOf = ({ url }: NodeParams): string => {
  try {
    return new URL(url).searchParams.get('node-id') ?? '';
  } catch {
    return '';
  }
};

export const FigmaFrameChip = ({ sessionId }: Props) => {
  const url = useSessionFigmaFrame({ sessionId });
  const dropdown = useDropdown({ expectedHeight: 140, expectedWidth: 320 });
  const { error, isBusy, link, unlink, clearError } = useLinkFigmaFrame({ sessionId });
  if (url !== null) {
    return (
      <span className="flex min-w-0 max-w-full shrink flex-col gap-tight">
        <Chip
          as="span"
          kind="reference"
          tone="neutral"
          emphasis="subtle"
          bordered={false}
          className="min-w-0 max-w-full shrink font-normal"
          testId="figma-frame-chip"
          title={url}
          icon={<Link2 size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
          label={`Figma frame ${nodeLabelOf({ url })}`}
          trailing={
            <IconButton
              icon={X}
              size="xs"
              iconSize={ICON_SIZE.mark}
              label="Remove the linked Figma frame"
              disabled={isBusy}
              onClick={() => void unlink()}
            />
          }
        />
        <FieldError id={UNLINK_ERROR_ID} error={error} />
      </span>
    );
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Link a Figma frame"
      trigger={
        <Chip
          as="button"
          kind="reference"
          tone="neutral"
          emphasis="subtle"
          bordered={false}
          className="font-normal"
          testId="figma-frame-add"
          hasPopup="dialog"
          expanded={dropdown.open}
          icon={<Link2 size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
          label="Link frame"
          ariaLabel="Link a Figma frame to this session"
          onClick={() => {
            clearError();
            dropdown.toggle();
          }}
        />
      }
    >
      <FigmaFramePasteForm
        error={error}
        isBusy={isBusy}
        onLink={link}
        onClearError={clearError}
        onDone={dropdown.close}
      />
    </AnchoredPopover>
  );
};
