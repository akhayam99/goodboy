import { Paperclip, Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, useDropdown, type MenuEntry } from '@goodboy/ui';
import { AppMenuList } from '../../../../actions/AppMenuList';
import { ATTACHMENT_LIMIT } from '../../../../attachments/pendingAttachment';
import type { PromptFieldFiles } from '../../../../../shared/components/PromptField';
import { NAMES } from '../../../../../shared/utils/names';

type Props = {
  readonly files: PromptFieldFiles;
  readonly isDisabled: boolean;
  readonly entries: ReadonlyArray<MenuEntry>;
};

export const StartPlusMenu = ({ files, isDisabled, entries }: Props) => {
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
      label: `Attach ${files.noun ?? 'files'}`,
      icon: Paperclip,
      isDisabled: files.attachments.length >= ATTACHMENT_LIMIT,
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
      <AppMenuList label="Add to the goal" entries={all} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
