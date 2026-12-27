import type { UnansweredRequest } from '@goodboy/db/unanswered-request';
import { denialReasonOf } from '../../../../../permissions/denialReasonOf';
import { requestedCallOf } from '../../../../../permissions/requestedCallOf';

type Props = {
  readonly requests: ReadonlyArray<UnansweredRequest>;
};

export const StoryUnanswered = ({ requests }: Props) => (
  <ul className="flex min-w-0 flex-col gap-tight">
    {requests.map(({ toolUseId, toolName, input, reason }) => (
      <li key={toolUseId} className="min-w-0">
        <code className="text-code whitespace-pre-wrap wrap-anywhere">
          {requestedCallOf({ toolName, input }) ?? toolName}
        </code>
        {reason === null ? null : (
          <p className="wrap-anywhere text-muted-foreground">{denialReasonOf({ reason })}</p>
        )}
      </li>
    ))}
  </ul>
);
