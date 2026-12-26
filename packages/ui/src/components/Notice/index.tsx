import { Children, Fragment, isValidElement, useId, useState, type ReactNode } from 'react';
import { ChevronRight, CircleAlert, CircleCheck, Info, TriangleAlert } from '../../icons';
import { cn } from '../../cn';
import { FOCUS_RING } from '../../focusRing';
import { ICON_SIZE, ICON_WEIGHT } from '../../iconSize';
import { FLOATING_SURFACE } from '../../floatingSurface';
import { tintClasses } from '../../tint';
import { Reveal } from '../Reveal';
import { ScrollFade } from '../ScrollFade';

export type NoticeTone = 'danger' | 'warning' | 'info' | 'success';

export type NoticePlacement = 'transcript' | 'inline' | 'banner' | 'floating' | 'row';

type Props = {
  readonly tone: NoticeTone;
  readonly placement: NoticePlacement;
  readonly title: ReactNode;
  readonly icon?: typeof Info;
  readonly body?: ReactNode;
  readonly detail?: string | null;
  readonly actions?: ReactNode;
  readonly role?: 'alert' | 'status';
  readonly className?: string;
  readonly iconTestId?: string;
  readonly children?: ReactNode;
};

const TONE_ICON = {
  danger: CircleAlert,
  warning: TriangleAlert,
  info: Info,
  success: CircleCheck,
} as const satisfies Record<NoticeTone, unknown>;

const PLACEMENT_SURFACE = {
  transcript: 'bg-transparent py-2 pl-4 pr-3',
  inline: 'rounded-md bg-subtle p-default',
  banner: 'rounded-md bg-subtle p-default',
  floating: cn(FLOATING_SURFACE, 'p-default'),
  row: 'bg-transparent py-1',
} as const satisfies Record<NoticePlacement, string>;

const PLACEMENT_TITLE = {
  transcript: 'text-meta',
  inline: 'text-meta',
  banner: 'text-meta',
  floating: 'text-body',
  row: 'text-ui',
} as const satisfies Record<NoticePlacement, string>;

type HasContentParams = {
  readonly node: ReactNode;
};

const hasContent = ({ node }: HasContentParams): boolean =>
  node !== undefined && node !== null && node !== false && node !== '';

const MAX_ACTIONS_BESIDE = 2;

const countActions = ({ node }: HasContentParams): number =>
  Children.toArray(node).reduce<number>((total, child) => {
    if (isValidElement<{ children?: ReactNode }>(child) && child.type === Fragment) {
      return total + countActions({ node: child.props.children });
    }
    return total + 1;
  }, 0);

export const Notice = ({
  tone,
  placement,
  title,
  icon,
  body,
  detail = null,
  actions,
  role,
  className,
  iconTestId,
  children,
}: Props) => {
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const detailId = useId();
  const tint = tintClasses(tone);
  const Icon = icon ?? TONE_ICON[tone];
  const hasDetail = detail !== null && detail.trim() !== '';
  const isTitleOnly = !hasContent({ node: body }) && !hasDetail && !hasContent({ node: children });
  const isRow = placement === 'row';
  const isActionsBeside = isRow || countActions({ node: actions }) <= MAX_ACTIONS_BESIDE;

  return (
    <div
      role={role}
      data-tone={tone}
      data-placement={placement}
      className={cn(
        '@container/notice relative w-full min-w-0 overflow-hidden',
        PLACEMENT_SURFACE[placement],
        className,
      )}
    >
      {placement === 'transcript' ? (
        <span
          aria-hidden
          data-notice-rail
          className={cn('absolute inset-y-0 left-0 w-0.5', tint.dot)}
        />
      ) : null}
      <div
        data-notice-layout
        className={cn(
          'grid items-start gap-y-2',
          isRow ? 'gap-x-default' : 'gap-x-3',
          isRow
            ? 'grid-cols-[auto_minmax(0,1fr)] items-center @md/notice:grid-cols-[auto_minmax(0,1fr)_auto]'
            : 'grid-cols-[auto_minmax(0,1fr)]',
          !isRow && isActionsBeside && '@md/notice:grid-cols-[auto_minmax(0,1fr)_auto]',
          isTitleOnly && isActionsBeside && '@md/notice:items-center',
        )}
      >
        <Icon
          size={ICON_SIZE.notice}
          weight={ICON_WEIGHT.notice}
          aria-hidden
          {...(iconTestId !== undefined ? { 'data-testid': iconTestId } : {})}
          className={cn(
            'shrink-0',
            !isTitleOnly && !isRow && 'mt-0.5',
            isRow && tone === 'info' ? 'text-muted-foreground' : tint.icon,
          )}
        />
        <div className={cn('flex min-w-0 flex-col items-start', isRow ? 'gap-0' : 'gap-1')}>
          <p
            className={cn(
              'w-full break-words text-foreground',
              !isRow && 'font-semibold',
              PLACEMENT_TITLE[placement],
            )}
          >
            {title}
          </p>
          {hasContent({ node: body }) && (
            <div className="w-full break-words text-meta text-muted-foreground">{body}</div>
          )}
          {hasDetail && (
            <button
              type="button"
              aria-expanded={isDetailOpen}
              aria-controls={isDetailOpen ? detailId : undefined}
              onClick={() => setIsDetailOpen((open) => !open)}
              className={cn(
                'inline-flex items-center gap-1 rounded-sm text-meta text-faint-foreground hover:text-muted-foreground',
                FOCUS_RING,
              )}
            >
              <ChevronRight
                size={ICON_SIZE.mark}
                aria-hidden
                className={cn('motion-safe:transition-transform', isDetailOpen && 'rotate-90')}
              />
              Details
            </button>
          )}
          {hasDetail && (
            <div className="w-full min-w-0 empty:hidden">
              <Reveal open={isDetailOpen}>
                <ScrollFade
                  fadeFrom="background"
                  className="max-h-48 w-full rounded-md border border-border-soft bg-background"
                >
                  <pre
                    id={detailId}
                    className="whitespace-pre-wrap break-words px-3 py-2 text-code text-muted-foreground"
                  >
                    {detail}
                  </pre>
                </ScrollFade>
              </Reveal>
            </div>
          )}
          {hasContent({ node: children }) && <div className="w-full">{children}</div>}
        </div>
        {hasContent({ node: actions }) && (
          <div
            className={cn(
              'col-start-2 flex flex-wrap items-center gap-2',
              isActionsBeside && '@md/notice:row-start-1',
              isActionsBeside && '@md/notice:col-start-3',
            )}
          >
            {actions}
          </div>
        )}
      </div>
    </div>
  );
};
