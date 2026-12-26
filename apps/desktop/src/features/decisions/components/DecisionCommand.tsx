import { ScrollFade } from '@goodboy/ui';

type Props = {
  readonly command: string;
};

export const DecisionCommand = ({ command }: Props) => (
  <div data-decision-command="" className="min-w-0 rounded-md bg-elevated">
    <ScrollFade className="max-h-40" isPageScroller={false} fadeSize="h-6">
      <code className="block px-3 py-2 text-code whitespace-pre-wrap wrap-anywhere text-foreground">
        {command}
      </code>
    </ScrollFade>
  </div>
);
