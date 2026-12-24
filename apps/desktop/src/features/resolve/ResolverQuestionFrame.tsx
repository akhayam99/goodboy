import type { ReactNode } from 'react';
import { CircleHelp } from '@goodboy/ui/icons';
import { ICON_SIZE, Markdown, tintClasses } from '@goodboy/ui';
import { landingLiveKey } from '../chat/reveal/landingLiveKey';
import { useFreshLanding } from '../chat/reveal/useFreshLanding';
import { FIX_RUN_QUESTION_COPY } from './reviewFlowCopy';

type Props = {
  readonly threadId: string;
  readonly question: string | null;
  readonly children?: ReactNode;
};

export const ResolverQuestionFrame = ({ threadId, question, children = null }: Props) => {
  const landing = useFreshLanding({
    liveKey: landingLiveKey({ scope: 'resolve-thread', id: threadId }),
    text: question ?? '',
  });

  return (
    <div
      role="group"
      aria-label={FIX_RUN_QUESTION_COPY.title}
      data-testid="resolver-question"
      className="flex min-w-0 flex-col gap-tight rounded-lg bg-subtle p-default ring-1 ring-border-soft"
    >
      <h2 className="flex items-center gap-tight text-meta text-foreground">
        <CircleHelp size={ICON_SIZE.control} aria-hidden className={tintClasses('warning').text} />
        {FIX_RUN_QUESTION_COPY.title}
      </h2>
      {question !== null && question !== '' && (
        <div key={landing.fadeKey} {...landing.fade} className="min-w-0">
          <Markdown text={question} variant="preview" className="text-body text-muted-foreground" />
        </div>
      )}
      {children}
    </div>
  );
};
