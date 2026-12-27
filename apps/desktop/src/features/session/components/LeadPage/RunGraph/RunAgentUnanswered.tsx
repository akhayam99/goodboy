import type { UnansweredRequest } from '@goodboy/db/unanswered-request';
import { permissionSubjectOf } from '../../../../permissions/permissionSubjectOf';
import { unansweredRequestOf } from '../../../../permissions/unansweredRequestOf';

type Props = {
  readonly requests: ReadonlyArray<UnansweredRequest>;
};

export const RunAgentUnanswered = ({ requests }: Props) => {
  const words = unansweredRequestOf({
    requests: requests.map(({ toolName, input }) => ({
      toolName,
      call: permissionSubjectOf({ toolName, input }),
    })),
  });
  if (words === null) {
    return null;
  }
  return (
    <span
      data-run-unanswered=""
      className="flex min-w-0 text-ui whitespace-pre text-muted-foreground @max-[480px]/agents:block @max-[480px]/agents:whitespace-normal"
    >
      <span className="shrink-0">{`${words.asked} `}</span>
      <code className="min-w-0 truncate text-code @max-[480px]/agents:inline @max-[480px]/agents:wrap-anywhere @max-[480px]/agents:whitespace-normal">
        {words.call}
      </code>
      <span className="shrink-0">{words.outcome}</span>
    </span>
  );
};
