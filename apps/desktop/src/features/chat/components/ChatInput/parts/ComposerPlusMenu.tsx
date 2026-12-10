import { useEffect, useState } from 'react';
import { Link2, Paperclip, Plus } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { AnchoredPopover, IconButton, useDropdown, type MenuEntry } from '@goodboy/ui';
import { FigmaDesignForm } from './FigmaDesignForm';
import { AppMenuList } from '../../../../actions/AppMenuList';
import { CHAT_PREFIXES } from '../lib';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';

type Props = {
  readonly onAttachFiles: () => void;
  readonly onInsertPrefix: (symbol: string) => void;
  readonly figmaSessionId?: SessionId;
  readonly disabled?: boolean;
};

export const ComposerPlusMenu = ({
  onAttachFiles,
  onInsertPrefix,
  figmaSessionId,
  disabled = false,
}: Props) => {
  const dropdown = useDropdown({ disabled, align: 'start', width: 'w-80', expectedHeight: 260 });
  const [isFigmaFormShown, setIsFigmaFormShown] = useState(false);
  useEffect(() => {
    if (!dropdown.open) {
      setIsFigmaFormShown(false);
    }
  }, [dropdown.open]);
  const entries: ReadonlyArray<MenuEntry> = [
    {
      kind: 'item',
      key: 'attach',
      label: 'Attach files',
      icon: Paperclip,
      onSelect: onAttachFiles,
    },
    ...(figmaSessionId === undefined
      ? []
      : [
          {
            kind: 'item',
            key: 'figma',
            label: 'Add Figma design',
            icon: Link2,
            shouldStayOpen: true,
            onSelect: () => setIsFigmaFormShown(true),
          } satisfies MenuEntry,
        ]),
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
      {isFigmaFormShown && figmaSessionId !== undefined ? (
        <FigmaDesignForm
          sessionId={figmaSessionId}
          onBack={() => setIsFigmaFormShown(false)}
          onDone={dropdown.close}
        />
      ) : (
        <AppMenuList label="Composer actions" entries={entries} onClose={dropdown.close} />
      )}
    </AnchoredPopover>
  );
};
