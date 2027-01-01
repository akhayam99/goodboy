import { useRef } from 'react';
import { X } from '@goodboy/ui/icons';
import { IconButton, SelectableRow, cn } from '@goodboy/ui';
import { BrowserFavicon } from './BrowserFavicon';

type Props = {
  readonly label: string;
  readonly url: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
  readonly turnText?: string | null;
  readonly isShown: boolean;
  readonly fromLabel?: string | null;
  readonly onSelect: () => void;
  readonly onClose?: () => void;
};

type NameParams = {
  readonly label: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
  readonly turnText: string | null;
};

const ASLEEP_NOTE = 'Asleep, opens where you left it';
const CLOSED_NOTE = 'Closed, reloads at its address when you open it';
const MIDDLE_BUTTON = 1;

const nameOf = ({ label, isPin, isAsleep, isClosed, turnText }: NameParams): string => {
  const named = isPin ? `${label}, pinned` : label;
  const lent = turnText === null ? '' : `, ${turnText}`;
  if (isClosed) {
    return `${named}, closed${lent}`;
  }
  return `${isAsleep ? `${named}, asleep` : named}${lent}`;
};

const hoverOf = ({ label, isPin, isAsleep, isClosed, turnText }: NameParams): string => {
  const named = isPin ? `${label}, pinned to the project` : label;
  const lent = turnText === null ? '' : `. ${turnText}`;
  if (isClosed) {
    return `${named}. ${CLOSED_NOTE}${lent}`;
  }
  return `${isAsleep ? `${named}. ${ASLEEP_NOTE}` : named}${lent}`;
};

export const BrowserTabChip = ({
  label,
  url,
  isPin,
  isAsleep,
  isClosed,
  turnText = null,
  isShown,
  fromLabel = null,
  onSelect,
  onClose,
}: Props) => {
  const canClose = !isPin && onClose !== undefined;
  const isMiddleClosedRef = useRef(false);
  const fromNote = fromLabel === null ? '' : `, from ${fromLabel}`;
  return (
    <div
      data-browser-tab={isShown ? 'active' : isPin ? 'pin' : 'tab'}
      data-browser-tab-form={isPin ? 'icon' : 'title'}
      data-dock-control=""
      onMouseDown={(event) => {
        if (event.button === MIDDLE_BUTTON && canClose) {
          isMiddleClosedRef.current = false;
          event.preventDefault();
        }
      }}
      onMouseUp={(event) => {
        if (event.button === MIDDLE_BUTTON && canClose && !isMiddleClosedRef.current) {
          isMiddleClosedRef.current = true;
          event.preventDefault();
          onClose();
        }
      }}
      onAuxClick={(event) => {
        if (event.button !== MIDDLE_BUTTON || !canClose) {
          return;
        }
        event.preventDefault();
        if (isMiddleClosedRef.current) {
          isMiddleClosedRef.current = false;
          return;
        }
        onClose();
      }}
      className={cn(
        'flex h-7 items-center overflow-hidden rounded-md text-ui',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring',
        isShown
          ? 'border border-button-edge bg-button-secondary text-foreground'
          : 'text-muted-foreground hover:bg-hover hover:text-foreground',
        isPin && 'w-7 shrink-0 basis-7',
        !isPin && 'min-w-30 max-w-50 shrink basis-30 pr-0.5',
        !isPin && isShown && 'min-w-37',
      )}
    >
      <SelectableRow
        selected={false}
        ariaLabel={`${nameOf({ label, isPin, isAsleep, isClosed, turnText })}${fromNote}`}
        title={`${hoverOf({ label, isPin, isAsleep, isClosed, turnText })}${fromNote}`}
        tooltipSide="top"
        ariaCurrent={isShown ? 'page' : undefined}
        onClick={onSelect}
        dataAttributes={{ 'data-browser-tab-select': true }}
        className={cn(
          'h-full min-w-0 flex-1 items-center gap-tight text-inherit hover:bg-transparent hover:text-inherit focus-visible:ring-0',
          isPin ? 'justify-center' : 'pl-2',
        )}
      >
        {url === '' ? null : (
          <BrowserFavicon url={url} isPin={isPin} isAsleep={isAsleep} isLent={turnText !== null} />
        )}
        {isPin ? null : <span className="min-w-0 truncate">{label}</span>}
      </SelectableRow>
      {canClose ? (
        <IconButton
          icon={X}
          label={`Close ${label}`}
          size="xs"
          variant="ghost"
          shortcut={isShown ? 'browser.closeTab' : undefined}
          tooltipSide="top"
          onClick={onClose}
          className={cn('shrink-0', !isShown && 'text-faint-foreground')}
        />
      ) : null}
    </div>
  );
};
