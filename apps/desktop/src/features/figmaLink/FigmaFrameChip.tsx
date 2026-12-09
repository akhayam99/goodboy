import { Link2, X } from '@goodboy/ui/icons';
import { AnchoredPopover, Chip, ICON_SIZE, Tooltip, useDropdown } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useSessionFigmaFrame } from '../../store/slices/slots/useSessionFigmaFrame';
import { FigmaFramePasteForm } from './FigmaFramePasteForm';
import { useLinkFigmaFrame } from './useLinkFigmaFrame';

type Props = {
  readonly sessionId: SessionId;
};

type NodeParams = {
  readonly url: string;
};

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
          <Tooltip content="Remove the linked Figma frame">
            <button
              type="button"
              aria-label="Remove the linked Figma frame"
              disabled={isBusy}
              className="flex shrink-0 items-center text-muted-foreground hover:text-foreground"
              onClick={() => void unlink()}
            >
              <X size={ICON_SIZE.mark} aria-hidden />
            </button>
          </Tooltip>
        }
      />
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
