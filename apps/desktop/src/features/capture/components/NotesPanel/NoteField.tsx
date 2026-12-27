import { useCallback, type ComponentProps, type Ref } from 'react';
import { cn } from '@goodboy/ui';
import { DICTATION_TARGETS } from '../../../../shared/dictation/dictationTargets';
import { useDictationField } from '../../../../shared/hooks/useDictationField';

type Props = Pick<
  ComponentProps<'textarea'>,
  'aria-describedby' | 'aria-invalid' | 'onKeyDown' | 'onScroll' | 'placeholder' | 'rows'
> & {
  readonly fieldRef: Ref<HTMLTextAreaElement>;
  readonly label: string;
  readonly value: string;
  readonly onType: (params: Typed) => void;
  readonly className?: string;
  readonly isBox?: boolean;
  readonly fieldId?: string;
};

export type Typed = {
  readonly value: string;
  readonly field: HTMLTextAreaElement | null;
};

export const NoteField = ({
  fieldRef,
  label,
  value,
  onType,
  className,
  isBox = false,
  fieldId,
  ...field
}: Props) => {
  const speak = useCallback((next: string) => onType({ value: next, field: null }), [onType]);
  const dictation = useDictationField({
    name: DICTATION_TARGETS.noteBox,
    value,
    onChange: speak,
    ...(fieldId !== undefined && { lastWords: { fieldId } }),
  });
  return (
    <textarea
      {...field}
      ref={fieldRef}
      dir="auto"
      aria-label={label}
      value={value}
      onChange={(event) => onType({ value: event.target.value, field: event.currentTarget })}
      spellCheck={false}
      autoComplete="off"
      data-note-box={isBox ? '' : undefined}
      {...dictation}
      className={cn(
        'min-w-0 resize-none bg-transparent text-prose wrap-anywhere text-foreground focus-visible:outline-none!',
        className,
      )}
    />
  );
};
