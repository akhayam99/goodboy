import { AnchoredPopover, IconButton, useDropdown } from '@goodboy/ui';
import { SmilePlus } from '@goodboy/ui/icons';
import type { SlackEmojiTable } from '../../../../shared/slackEmoji/slackEmojiOf';
import { EmojiGrid } from './EmojiGrid';

type PickParams = {
  readonly name: string;
};

type Props = {
  readonly emoji: SlackEmojiTable;
  readonly isDisabled?: boolean;
  readonly onPick: (params: PickParams) => void;
};

const EXPECTED_HEIGHT_PX = 240;
const EXPECTED_WIDTH_PX = 320;

export const AddReactionButton = ({ emoji, isDisabled = false, onPick }: Props) => {
  const dropdown = useDropdown({
    width: 'w-80',
    expectedWidth: EXPECTED_WIDTH_PX,
    expectedHeight: EXPECTED_HEIGHT_PX,
  });
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Add a reaction"
      trigger={
        <IconButton
          icon={SmilePlus}
          label="Add a reaction"
          size="xs"
          disabled={isDisabled}
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        />
      }
    >
      <div className="p-tight">
        <EmojiGrid
          emoji={emoji}
          onPick={({ name }) => {
            dropdown.close();
            onPick({ name });
          }}
        />
      </div>
    </AnchoredPopover>
  );
};
