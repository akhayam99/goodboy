import { Markdown } from '@goodboy/ui';
import type { VoiceTurnItem } from '@goodboy/types';
import { AnswerRefs } from './AnswerRefs';

type AnswerItem = Extract<VoiceTurnItem, { readonly kind: 'answer' }>;

type Props = {
  readonly answer: AnswerItem;
};

export const AssistantAnswer = ({ answer }: Props) => (
  <div
    data-assistant-answer=""
    className="flex min-w-0 flex-col gap-tight text-prose text-foreground"
  >
    <Markdown text={answer.markdown} />
    <AnswerRefs refs={answer.refs} />
  </div>
);
