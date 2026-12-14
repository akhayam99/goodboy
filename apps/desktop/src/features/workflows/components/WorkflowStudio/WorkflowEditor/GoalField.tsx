import { Target, Undo2 } from '@goodboy/ui/icons';
import { cn, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { PromptField, type PromptFieldFiles } from '../../../../../shared/components/PromptField';

type Props = {
  readonly label?: string;
  readonly id?: string;
  readonly value: string;
  readonly placeholder?: string;
  readonly hasSessionGoal: boolean;
  readonly isSessionGoal: boolean;
  readonly canUndo: boolean;
  readonly isPolishing: boolean;
  readonly disabled: boolean;
  readonly files?: PromptFieldFiles;
  readonly notice?: string | null;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
  readonly onSubmit?: () => void;
  readonly onUseSessionGoal: () => void;
  readonly onUndo: () => void;
  readonly onPolish: () => void;
};

const TOOL_CLASS =
  'inline-flex h-6 shrink-0 items-center gap-1 rounded-md in-data-[material=glass]:rounded-full px-2 text-chip text-muted-foreground transition-colors hover:bg-hover hover:text-foreground disabled:cursor-not-allowed disabled:opacity-50';

const SESSION_PLACEHOLDER = 'What should this run get done? The session goal, or one part of it.';

export const GoalField = ({
  label = 'Goal',
  id = 'workflow-goal',
  value,
  placeholder = SESSION_PLACEHOLDER,
  hasSessionGoal,
  isSessionGoal,
  canUndo,
  isPolishing,
  disabled,
  files,
  notice = null,
  onChange,
  onBlur,
  onSubmit,
  onUseSessionGoal,
  onUndo,
  onPolish,
}: Props) => (
  <PromptField
    kind="document"
    label={label}
    id={id}
    value={value}
    onChange={onChange}
    onBlur={onBlur}
    {...(onSubmit !== undefined && {
      onSubmit,
      isSubmitBlocked: disabled || isPolishing,
      keyLabels: { send: 'start' },
    })}
    placeholder={placeholder}
    disabled={disabled || isPolishing}
    hasPreview
    notice={notice}
    minRows={2}
    maxRows={6}
    {...(files !== undefined && { files })}
    actions={
      <div className="flex shrink-0 items-center gap-1">
        {hasSessionGoal ? (
          <button
            type="button"
            onClick={onUseSessionGoal}
            disabled={disabled || isPolishing || isSessionGoal}
            className={TOOL_CLASS}
          >
            <Target size={ICON_SIZE.row} aria-hidden /> Use the session goal
          </button>
        ) : null}
        {canUndo ? (
          <button
            type="button"
            onClick={onUndo}
            disabled={disabled || isPolishing}
            aria-label={`Undo ${label.toLowerCase()} change`}
            className={TOOL_CLASS}
          >
            <Undo2 size={ICON_SIZE.row} aria-hidden /> Undo
          </button>
        ) : null}
        <button
          type="button"
          onClick={onPolish}
          disabled={disabled || isPolishing || value.trim().length === 0}
          aria-label={`Polish ${label.toLowerCase()}`}
          className={TOOL_CLASS}
        >
          <CONCEPT_ICONS.enhance size={ICON_SIZE.row} aria-hidden />
          <span className={cn(isPolishing && 'text-shimmer')}>Polish</span>
        </button>
      </div>
    }
  />
);
