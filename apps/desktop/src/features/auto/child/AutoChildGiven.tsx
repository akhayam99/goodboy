import { useState } from 'react';
import { FileText, Image, type IconGlyph } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, Reveal } from '@goodboy/ui';
import { countNoun } from '../../../shared/utils/countNoun';
import type { GivenSnapshotItem, GivenSnapshotKind } from '../chat/launchSnapshotOf';

const ICONS: Readonly<Record<GivenSnapshotKind, IconGlyph>> = {
  result: FileText,
  artifact: FileText,
  image: Image,
};

const ITEMS_SHOWN = 5;

type Props = {
  readonly items: ReadonlyArray<GivenSnapshotItem>;
};

export const AutoChildGiven = ({ items }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  if (items.length === 0) {
    return null;
  }
  return (
    <>
      <Button
        variant="quiet"
        size="xs"
        aria-expanded={isOpen}
        data-auto-child-given=""
        className="px-0"
        onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      >
        <FileText size={ICON_SIZE.control} aria-hidden />
        {`${countNoun({ count: items.length, one: 'file' })} given`}
      </Button>
      <div className="w-full min-w-0 empty:hidden">
        <Reveal open={isOpen}>
          <ul
            aria-label="Given to the agent"
            className="flex w-full min-w-0 flex-wrap gap-x-3 gap-y-1"
          >
            {items.slice(0, ITEMS_SHOWN).map((item) => {
              const Icon = ICONS[item.kind];
              return (
                <li key={`${item.kind}:${item.ref}`} className="flex min-w-0 items-center gap-1">
                  <Icon
                    size={ICON_SIZE.control}
                    className="shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <span className="min-w-0 truncate text-foreground">{item.label}</span>
                </li>
              );
            })}
            {items.length > ITEMS_SHOWN && (
              <li key="more" className="text-muted-foreground">
                {`+${items.length - ITEMS_SHOWN}`}
              </li>
            )}
          </ul>
        </Reveal>
      </div>
    </>
  );
};
