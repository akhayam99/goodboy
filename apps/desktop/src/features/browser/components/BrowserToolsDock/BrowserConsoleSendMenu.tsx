import { useMemo } from 'react';
import { Bot, ChevronDown } from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import {
  AnchoredPopover,
  Button,
  ICON_SIZE,
  MENU_MAX_WIDTH,
  Tooltip,
  useDropdown,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { AppMenuList } from '../../../actions/AppMenuList';
import { consoleSendTargetsOf } from '../../consoleSendTargetsOf';

type SendParams = {
  readonly sessionId: SessionId;
};

type Props = {
  readonly sessionId: SessionId;
  readonly isDisabled: boolean;
  readonly onSend: (params: SendParams) => void;
};

const SEND_LABEL = 'Send to session';

export const BrowserConsoleSendMenu = ({ sessionId, isDisabled, onSend }: Props) => {
  const sessions = useAppStore((state) => state.sessions);
  const dropdown = useDropdown({
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 200,
    expectedWidth: 240,
  });
  const targets = useMemo(
    () => consoleSendTargetsOf({ sessions, sessionId }),
    [sessions, sessionId],
  );
  const lone = targets.length === 1 ? targets[0] : undefined;
  if (lone !== undefined) {
    return (
      <Tooltip content={lone.title} anchorClassName="shrink-0">
        <Button
          variant="secondary"
          size="xs"
          disabled={isDisabled}
          onClick={() => onSend({ sessionId: lone.sessionId })}
        >
          <Bot size={ICON_SIZE.row} aria-hidden />
          {SEND_LABEL}
        </Button>
      </Tooltip>
    );
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="shrink-0"
      trigger={
        <Button
          variant="secondary"
          size="xs"
          disabled={isDisabled || targets.length === 0}
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        >
          <Bot size={ICON_SIZE.row} aria-hidden />
          {SEND_LABEL}
          <ChevronDown size={ICON_SIZE.row} aria-hidden />
        </Button>
      }
    >
      <AppMenuList
        label={SEND_LABEL}
        onClose={dropdown.close}
        entries={targets.map((target) => ({
          kind: 'item' as const,
          key: target.sessionId,
          label: target.title,
          hint: target.isCurrent ? 'This session' : null,
          onSelect: () => onSend({ sessionId: target.sessionId }),
        }))}
      />
    </AnchoredPopover>
  );
};
