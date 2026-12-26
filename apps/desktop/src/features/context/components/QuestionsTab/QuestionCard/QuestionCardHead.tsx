import { cn, tintClasses, type MenuEntry } from '@goodboy/ui';
import { AGENT_KIND_META, type AgentKind } from '../../../../session/agent-kind';
import type { QuestionParts } from '../../../questionParts';
import { QuestionBlockingMark } from './QuestionBlockingMark';
import { QuestionCardControls } from './QuestionCardControls';
import { QuestionCardText } from './QuestionCardText';
import { QuestionCardTop } from './QuestionCardTop';
import type { QuestionPagerModel } from './QuestionPager';

type Props = {
  readonly parts: QuestionParts;
  readonly isCompact: boolean;
  readonly isDocked: boolean;
  readonly isBlocking: boolean;
  readonly note: string | null;
  readonly askerKind: AgentKind | null;
  readonly age: string;
  readonly pager: QuestionPagerModel | null;
  readonly menu: ReadonlyArray<MenuEntry> | null;
  readonly onDismiss: (() => void) | null;
};

export const QuestionCardHead = ({
  parts,
  isCompact,
  isDocked,
  isBlocking,
  note,
  askerKind,
  age,
  pager,
  menu,
  onDismiss,
}: Props) => {
  const hasControls = pager !== null || onDismiss !== null || menu !== null;
  const hasMarkRow = isCompact && note === null && (isDocked || isBlocking);
  const hasInlineControls = isCompact && !hasMarkRow && hasControls;
  return (
    <>
      {isCompact ? null : (
        <QuestionCardTop
          age={age}
          isBlocking={isBlocking}
          pager={pager}
          menu={menu}
          onDismiss={onDismiss}
        />
      )}
      {hasMarkRow ? (
        <div
          data-question-top=""
          className="flex min-h-6 min-w-0 items-center justify-between gap-2"
        >
          {isDocked ? (
            <span className={cn('min-w-0 flex-1 truncate text-ui', tintClasses('warning').text)}>
              {askerKind === null ? 'The agent' : AGENT_KIND_META[askerKind].noun} asks
            </span>
          ) : null}
          {isBlocking ? <QuestionBlockingMark /> : null}
          {hasControls ? (
            <QuestionCardControls pager={pager} menu={menu} onDismiss={onDismiss} />
          ) : null}
        </div>
      ) : null}
      {hasInlineControls ? (
        <div data-question-top="" className="flex min-w-0 items-start gap-tight">
          <div className="min-w-0 flex-1">
            <QuestionCardText parts={parts} isCompact={isCompact} note={note} />
          </div>
          <QuestionCardControls pager={pager} menu={menu} onDismiss={onDismiss} />
        </div>
      ) : (
        <QuestionCardText parts={parts} isCompact={isCompact} note={note} />
      )}
    </>
  );
};
