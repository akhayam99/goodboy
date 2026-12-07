import { Paperclip, Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, MenuList, useDropdown, type MenuEntry } from '@goodboy/ui';
import { NAMES } from '../../utils/names';
import type { PromptFieldFiles } from './index';

type Props = {
  readonly files: PromptFieldFiles;
  readonly noun: string;
  readonly isDisabled: boolean;
  readonly isAttachFull: boolean;
  readonly entries: ReadonlyArray<MenuEntry>;
};

export const PromptFieldPlus = ({ files, noun, isDisabled, isAttachFull, entries }: Props) => {
  const dropdown = useDropdown({
    disabled: isDisabled,
    align: 'start',
    width: 'w-60',
    expectedHeight: 220,
  });
  const all: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'attach',
      label: `Attach ${noun}`,
      icon: Paperclip,
      isDisabled: isAttachFull,
      onSelect: () => files.fileInputRef.current?.click(),
    },
    ...entries,
  ];

  return (
    <AnchoredPopover
      dropdown={dropdown}
      trigger={
        <IconButton
          icon={Plus}
          label={NAMES.addToMessage}
          variant="ghost"
          disabled={isDisabled}
          onClick={dropdown.toggle}
        />
      }
    >
      <MenuList label="Add to the goal" entries={all} onClose={dropdown.close} isAutoFocus />
    </AnchoredPopover>
  );
};
