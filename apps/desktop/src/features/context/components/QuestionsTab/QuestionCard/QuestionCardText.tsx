import { FileText } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, Markdown } from '@goodboy/ui';
import type { QuestionParts } from '../../../questionParts';

type Props = {
  readonly parts: QuestionParts;
  readonly isCompact: boolean;
  readonly note?: string | null;
};

export const QuestionCardText = ({ parts, isCompact, note = null }: Props) => (
  <div className={cn('flex min-w-0 flex-col', isCompact ? 'gap-tight' : 'gap-default')}>
    <div className={cn('flex min-w-0 flex-col', isCompact ? 'gap-1' : 'gap-2')}>
      <h2
        data-question-header=""
        className={cn(
          'min-w-0 break-words [text-wrap:pretty] text-foreground select-text',
          isCompact ? 'text-heading' : 'text-title',
        )}
      >
        {parts.title}
      </h2>
      {note === null ? null : (
        <p data-question-note="" className="min-w-0 text-meta text-muted-foreground">
          {note}
        </p>
      )}
      {parts.context.length > 0 && (
        <Markdown
          text={parts.context}
          className={cn(
            'min-w-0 break-words text-muted-foreground select-text',
            isCompact && 'line-clamp-3',
          )}
        />
      )}
    </div>
    {!isCompact && parts.files.length > 0 && (
      <div className="flex flex-wrap gap-2">
        {parts.files.map((file) => (
          <span
            key={file}
            className="inline-flex items-center gap-1 rounded-sm border border-border-soft bg-fill px-2 text-code text-muted-foreground"
          >
            <FileText size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
            {file}
          </span>
        ))}
      </div>
    )}
  </div>
);
