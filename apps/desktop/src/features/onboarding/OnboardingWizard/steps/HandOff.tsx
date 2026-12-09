import { cn } from '@goodboy/ui';
import type { IssueCandidate } from '../../../integrations/fetchIssueCandidates';
import { StepListRow } from './StepListRow';

type Props = {
  readonly rows: ReadonlyArray<IssueCandidate>;
  readonly folderName: string;
  readonly pickedId: string | null;
  readonly onPick: (issue: IssueCandidate) => void;
};

const PROVIDER_NAME: Readonly<Record<IssueCandidate['provider'], string>> = {
  github: 'GitHub',
  gitlab: 'GitLab',
  bitbucket: 'Bitbucket',
  linear: 'Linear',
  jira: 'Jira',
  sentry: 'Sentry',
  slack: 'Slack',
};

export const HandOff = ({ rows, folderName, pickedId, onPick }: Props) => (
  <div className="flex flex-col gap-default">
    <ul aria-label="Issues" className="flex flex-col rounded-lg bg-fill p-1">
      {rows.map((issue) => {
        const isPicked = issue.externalId === pickedId;
        return (
          <StepListRow
            key={`${issue.provider}:${issue.externalId}`}
            rowId={issue.externalId}
            isPressed={isPicked}
            onPress={() => onPick(issue)}
            icon={
              <span
                className={cn(
                  'size-4 rounded-full ring-inset motion-safe:transition-shadow',
                  isPicked ? 'ring-[5px] ring-primary' : 'ring-1 ring-border',
                )}
              />
            }
            name={
              <span className="flex min-w-0 items-center gap-2">
                <span className="shrink-0 text-code text-faint-foreground">{issue.identifier}</span>
                <span className="truncate">{issue.title}</span>
              </span>
            }
            line={`${folderName} · ${PROVIDER_NAME[issue.provider]}`}
          />
        );
      })}
    </ul>
    <p className="text-meta text-faint-foreground">
      Pick an issue to fill the task. You can edit it before you start.
    </p>
  </div>
);
