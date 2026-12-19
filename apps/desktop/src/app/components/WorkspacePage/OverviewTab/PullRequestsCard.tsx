import { ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { countNoun } from '../../../../shared/utils/countNoun';
import { OverviewCard } from './OverviewCard';
import { OverviewSentence } from './OverviewSentence';
import type { OverviewPullRequest } from './overviewWorkOf';

type Props = {
  readonly pullRequests: ReadonlyArray<OverviewPullRequest>;
  readonly onOpen: () => void;
};

const VISIBLE_ROWS = 5;

export const PullRequestsCard = ({ pullRequests, onOpen }: Props) => (
  <OverviewCard
    title="Open pull requests"
    icon={CONCEPT_ICONS.pr}
    actionLabel="Open Board"
    onAction={onOpen}
    className="lg:col-span-2"
  >
    {pullRequests.length === 0 ? (
      <OverviewSentence>No pull request is open.</OverviewSentence>
    ) : (
      <>
        <p className="text-meta text-muted-foreground">
          {countNoun({ count: pullRequests.length, one: 'pull request' })} open
        </p>
        <ul className="flex flex-col gap-tight">
          {pullRequests.slice(0, VISIBLE_ROWS).map((request) => (
            <li key={request.sessionId} className="flex min-w-0 items-center gap-default">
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
            </li>
          ))}
        </ul>
      </>
    )}
  </OverviewCard>
);
