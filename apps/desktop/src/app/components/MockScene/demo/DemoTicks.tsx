import { Check } from '@goodboy/ui/icons';
import { FOCUS_RING, ICON_SIZE, ROW_INTERACTIVE, cn } from '@goodboy/ui';
import { CLOSING_ID } from './closingId';
import { CLOSING_TITLE } from './closingTitle';
import type { DemoChapter } from './demoChapters';
import type { GroupAccess } from './hints/groupAccessOf';
import type { HintProgress } from './hints/hintProgressTypes';
import { hintTally } from './hints/hintTally';

type IdParams = {
  readonly id: string;
};

type Props = {
  readonly chapters: ReadonlyArray<DemoChapter>;
  readonly progress: HintProgress;
  readonly activeId: string;
  readonly accessOf: (params: IdParams) => GroupAccess;
  readonly onSelect: (params: IdParams) => void;
  readonly onIntent: (params: IdParams) => void;
};

type Tick = {
  readonly id: string;
  readonly label: string;
  readonly title: string;
  readonly detail: string;
};

export const DemoTicks = ({
  chapters,
  progress,
  activeId,
  accessOf,
  onSelect,
  onIntent,
}: Props) => {
  const ticks: ReadonlyArray<Tick> = [
    ...chapters.map((chapter) => {
      const tally = hintTally({ chapter, progress });
      return {
        id: chapter.id,
        label: chapter.tick,
        title: chapter.title,
        detail: `${chapter.title}, ${tally.tried} of ${tally.total}`,
      };
    }),
    ...(accessOf({ id: CLOSING_ID }) === 'locked'
      ? []
      : [{ id: CLOSING_ID, label: 'Get', title: CLOSING_TITLE, detail: CLOSING_TITLE }]),
  ];
  return (
    <nav aria-label="Playground groups" className="min-w-0">
      <ol className="flex items-center gap-1">
        {ticks.map((tick) => {
          const access = accessOf({ id: tick.id });
          const isLocked = access === 'locked';
          const isActive = tick.id === activeId;
          return (
            <li key={tick.id}>
              <button
                type="button"
                aria-disabled={isLocked ? true : undefined}
                aria-current={isActive ? 'page' : undefined}
                data-access={access}
                data-selected={isActive ? 'true' : 'false'}
                title={isLocked ? undefined : tick.title}
                onClick={isLocked ? undefined : () => onSelect({ id: tick.id })}
                onPointerEnter={isLocked ? undefined : () => onIntent({ id: tick.id })}
                onFocus={isLocked ? undefined : () => onIntent({ id: tick.id })}
                className={cn(
                  'flex h-8 items-center gap-1 whitespace-nowrap rounded-md px-2 text-ui',
                  isLocked
                    ? cn('cursor-default text-faint-foreground', FOCUS_RING)
                    : ROW_INTERACTIVE,
                  isActive ? 'bg-selected text-foreground' : 'text-muted-foreground',
                )}
              >
                {access === 'done' ? <Check size={ICON_SIZE.row} aria-hidden /> : null}
                <span aria-hidden>{tick.label}</span>
                <span className="sr-only">{tick.detail}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
