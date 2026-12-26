import { InlineMarkdown, Markdown, cn } from '@goodboy/ui';
import { SummaryCode } from './SummaryCode';

type Props = {
  readonly text: string;
  readonly isClamped?: boolean;
  readonly className?: string;
};

export const ContextProse = ({ text, isClamped = false, className }: Props) => {
  const value = text.trim();
  if (!isClamped && value.includes('\n')) {
    return (
      <div className={cn('[overflow-wrap:anywhere] [&_pre]:whitespace-pre-wrap', className)}>
        <Markdown text={value} />
      </div>
    );
  }
  return (
    <p className={cn('text-body [overflow-wrap:anywhere]', isClamped && 'line-clamp-2', className)}>
      <InlineMarkdown text={value.replaceAll('\n', ' ')} codeAs={SummaryCode} hasLinks />
    </p>
  );
};
