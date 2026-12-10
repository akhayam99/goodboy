import { SelectableRow, cn } from '@goodboy/ui';
import { BrowserFavicon } from './BrowserFavicon';
import type { BrowserTabForm } from './browserTabFormOf';

type Props = {
  readonly label: string;
  readonly form: BrowserTabForm;
  readonly url: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
  readonly onSelect: () => void;
};

const ASLEEP_NOTE = 'Asleep, opens at its address and may reload';

type NameParams = {
  readonly label: string;
  readonly isPin: boolean;
  readonly isAsleep: boolean;
};

const nameOf = ({ label, isPin, isAsleep }: NameParams): string => {
  const named = isPin ? `${label}, pinned` : label;
  return isAsleep ? `${named}, asleep` : named;
};

const hoverOf = ({ label, isPin, isAsleep }: NameParams): string => {
  const named = isPin ? `${label}, pinned to the project` : label;
  return isAsleep ? `${named}. ${ASLEEP_NOTE}` : named;
};

export const BrowserTabChip = ({ label, form, url, isPin, isAsleep, onSelect }: Props) => {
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
        ariaLabel={nameOf({ label, isPin, isAsleep })}
        title={hoverOf({ label, isPin, isAsleep })}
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
