import { Paperclip, Plus } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, useDropdown, type MenuEntry } from '@goodboy/ui';
import { AppMenuList } from '../../../../actions/AppMenuList';
import { CHAT_PREFIXES } from '../lib';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';

type Props = {
  readonly onAttachFiles: () => void;
  readonly onInsertPrefix: (symbol: string) => void;
  readonly disabled?: boolean;
};

export const ComposerPlusMenu = ({ onAttachFiles, onInsertPrefix, disabled = false }: Props) => {
  const dropdown = useDropdown({ disabled, align: 'start', width: 'w-60', expectedHeight: 220 });
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'attach',
      label: 'Attach files',
      icon: Paperclip,
      onSelect: onAttachFiles,
    },
    ...CHAT_PREFIXES.map((prefix): MenuEntry => ({
      kind: 'item',
      key: prefix.symbol,
      label: 'Run a script',
      icon: CONCEPT_ICONS.scripts,
      hint: prefix.symbol,
      onSelect: () => onInsertPrefix(prefix.symbol),
    })),
  ];

  return (
    <AnchoredPopover
      dropdown={dropdown}
      trigger={
        <IconButton
          icon={Plus}
          label={NAMES.addToMessage}
          variant="ghost"
          disabled={disabled}
          onClick={dropdown.toggle}
        />
      }
    >
      <AppMenuList label="Composer actions" entries={entries} onClose={dropdown.close} />
    </AnchoredPopover>
  );
};
