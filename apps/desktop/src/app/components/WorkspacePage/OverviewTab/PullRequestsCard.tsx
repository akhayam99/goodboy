import type { SessionId } from '@goodboy/types';
import { EmptyLine, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { OverviewCard } from './OverviewCard';
import { OverviewRow } from './OverviewRow';
import type { OverviewPullRequest } from './overviewWorkOf';

type OpenPullRequestParams = {
  readonly sessionId: SessionId;
};

type Props = {
  readonly pullRequests: ReadonlyArray<OverviewPullRequest>;
  readonly onOpen: () => void;
  readonly onOpenPullRequest: (params: OpenPullRequestParams) => void;
};

const VISIBLE_ROWS = 5;

export const PullRequestsCard = ({ pullRequests, onOpen, onOpenPullRequest }: Props) => (
  <OverviewCard
    title="Open pull requests"
    icon={CONCEPT_ICONS.pr}
    actionLabel="Open Board"
    onAction={onOpen}
    className="lg:col-span-2"
  >
    {pullRequests.length === 0 ? (
      <EmptyLine>No pull request is open.</EmptyLine>
    ) : (
      <>
        <p className="text-meta text-muted-foreground">
          {countNoun({ count: pullRequests.length, one: 'pull request' })} open
        </p>
        <ul className="flex flex-col gap-tight">
          {pullRequests.slice(0, VISIBLE_ROWS).map((request) => (
            <OverviewRow
              key={request.sessionId}
              label={`Open ${request.title}`}
              name={request.title}
              openLabel="Open pull request"
              onOpen={() => onOpenPullRequest({ sessionId: request.sessionId })}
            >
              <CONCEPT_ICONS.pr size={ICON_SIZE.control} aria-hidden className="shrink-0" />
              <span className="min-w-0 flex-1 truncate text-body text-foreground">
                {request.title}
              </span>
              <span className="w-32 shrink-0 truncate text-body text-muted-foreground">
                {request.repo}
              </span>
              <span className="w-40 shrink-0 truncate text-right text-body text-muted-foreground">
                {request.word}
              </span>
            </OverviewRow>
          ))}
        </ul>
      </>
    )}
  </OverviewCard>
);
