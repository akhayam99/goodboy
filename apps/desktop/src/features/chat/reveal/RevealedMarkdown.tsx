import { Markdown } from '@goodboy/ui';
import { useRevealedMarkdown } from './useRevealedMarkdown';

type Props = {
  readonly liveKey: string;
  readonly itemKey: string;
  readonly text: string;
  readonly isComplete?: boolean;
};

export const RevealedMarkdown = ({ liveKey, itemKey, text, isComplete = true }: Props) => {
  const reveal = useRevealedMarkdown({ runId: liveKey, itemKey, text, isComplete });
  return (
    <div ref={reveal.rootRef} aria-busy={reveal.isRevealing ? true : undefined} className="min-w-0">
      {reveal.text === '' ? null : <Markdown text={reveal.text} fresh={reveal.fresh} />}
    </div>
  );
};
