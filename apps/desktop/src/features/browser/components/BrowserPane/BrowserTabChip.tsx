import { SelectableRow, cn, type TabForm } from '@goodboy/ui';
import { BrowserFavicon } from './BrowserFavicon';

type Props = {
  readonly label: string;
  readonly form: TabForm;
  readonly url: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
  readonly onSelect: () => void;
};

const ASLEEP_NOTE = 'Asleep, opens where you left it';
const CLOSED_NOTE = 'Closed, reloads at its address when you open it';

type NameParams = {
  readonly label: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly isClosed: boolean;
};

const nameOf = ({ label, isPin, isAsleep, isClosed }: NameParams): string => {
  const named = isPin ? `${label}, pinned` : label;
  if (isClosed) {
    return `${named}, closed`;
  }
  return isAsleep ? `${named}, asleep` : named;
};

const hoverOf = ({ label, isPin, isAsleep, isClosed }: NameParams): string => {
  const named = isPin ? `${label}, pinned to the project` : label;
  if (isClosed) {
    return `${named}. ${CLOSED_NOTE}`;
  }
  return isAsleep ? `${named}. ${ASLEEP_NOTE}` : named;
};

export const BrowserTabChip = ({
  label,
  form,
  url,
  isPin,
  isAsleep,
  isClosed,
  onSelect,
}: Props) => {
  const isIcon = isPin || form !== 'titles';
  return (
    <div
      data-browser-tab={isPin ? 'pin' : 'tab'}
      data-browser-tab-form={isIcon ? 'icon' : 'title'}
      className={cn(
        'flex h-7 items-center overflow-hidden rounded-md text-ui text-muted-foreground',
        'hover:bg-hover hover:text-foreground',
        'has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus-ring',
        'motion-safe:transition-[flex-basis,width,background-color,color] motion-safe:duration-(--duration-base) motion-safe:ease-(--ease-enter)',
        isIcon ? 'w-7 shrink-0 basis-7' : 'min-w-24 max-w-48 shrink basis-32',
      )}
    >
      <SelectableRow
        selected={false}
        ariaLabel={nameOf({ label, isPin, isAsleep, isClosed })}
        title={hoverOf({ label, isPin, isAsleep, isClosed })}
        tooltipSide="top"
        onClick={onSelect}
        className={cn(
          'h-full min-w-0 flex-1 items-center gap-2 text-inherit hover:bg-transparent hover:text-inherit focus-visible:ring-0',
          isIcon ? 'justify-center' : 'px-2',
        )}
      >
        <BrowserFavicon url={url} isPin={isPin} isAsleep={isAsleep} />
        {isIcon ? null : <span className="min-w-0 truncate">{label}</span>}
      </SelectableRow>
    </div>
  );
};
