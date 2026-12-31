import type { AutoArtifactLedgerRow } from '@goodboy/db';
import type { RunGraphRow } from '../../auto/graph/runGraphTypes';
import type { WorkArtifact, WorkFiles, WorkRequest, WorkResults } from './workTypes';

export type KnownRequest = WorkRequest & {
  readonly number: number;
};

type RowsParams = {
  readonly rows: ReadonlyArray<RunGraphRow>;
};

type ArtifactParams = RowsParams & {
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
};

type RequestParams = RowsParams & {
  readonly known: ReadonlyArray<KnownRequest>;
  readonly leadText: string;
  readonly takenUrls: Set<string>;
  readonly ownedUrls: ReadonlySet<string>;
};

type Params = ArtifactParams & RequestParams;

type UrlParams = {
  readonly url: string;
};

type MentionParams = {
  readonly request: KnownRequest;
  readonly known: ReadonlyArray<KnownRequest>;
  readonly text: string;
};

const REQUEST_NUMBER = /\/(?:pull|pulls|merge_requests|pull-requests)\/(\d+)/;

const changedFilesOf = ({ rows }: RowsParams): WorkFiles | null => {
  const writers = rows.filter((row) => row.story.made.changedFileCount > 0);
  if (writers.length === 0) {
    return null;
  }
  const paths = new Set(writers.flatMap((row) => row.story.made.changedPaths));
  const unnamed = writers.reduce(
    (total, { story: { made } }) =>
      total +
      (made.changedPaths.length === 0
        ? made.changedFileCount
        : Math.max(0, (made.changedTotals?.files ?? 0) - made.changedPaths.length)),
    0,
  );
  const totals = writers.flatMap((row) => row.story.made.changedTotals ?? []);
  const isCounted = totals.length === writers.length;
  return {
    count: paths.size + unnamed,
    added: isCounted ? totals.reduce((sum, { added }) => sum + added, 0) : null,
    removed: isCounted ? totals.reduce((sum, { removed }) => sum + removed, 0) : null,
    agentId: writers.at(-1)?.agentId ?? null,
  };
};

const artifactsOf = ({ rows, artifacts }: ArtifactParams): ReadonlyArray<WorkArtifact> => {
  const owners = new Set(
    rows.flatMap((row) => row.story.tries.map((attempt) => attempt.delegationId)),
  );
  return artifacts
    .filter(({ artifact }) => owners.has(artifact.ownerDelegationId))
    .map(({ artifact, title }) => ({ id: artifact.artifactId, kind: artifact.kind, title }));
};

const unknownRequestOf = ({ url }: UrlParams): WorkRequest => {
  const number = REQUEST_NUMBER.exec(url)?.[1];
  return {
    url,
    label: number === undefined ? 'Pull request' : `#${number}`,
    state: null,
    mountId: null,
  };
};

const isMentioned = ({ request, known, text }: MentionParams): boolean =>
  (request.url !== null && text.includes(request.url)) ||
  (known.filter(({ number }) => number === request.number).length === 1 &&
    new RegExp(`(?:^|[^\\w/])[#!]${request.number}(?!\\d)`).test(text));

const requestsOf = ({
  rows,
  known,
  leadText,
  takenUrls,
  ownedUrls,
}: RequestParams): ReadonlyArray<WorkRequest> => {
  const opened = rows.flatMap((row) => row.story.made.pullRequest?.url ?? []);
  const byAgents = opened.map(
    (url) => known.find((request) => request.url === url) ?? unknownRequestOf({ url }),
  );
  const byLead = known.filter(
    (request) =>
      request.url !== null &&
      !ownedUrls.has(request.url) &&
      isMentioned({ request, known, text: leadText }),
  );
  return [...byAgents, ...byLead].flatMap(
    ({ url, label, state, mountId }): ReadonlyArray<WorkRequest> => {
      if (url === null || takenUrls.has(url)) {
        return [];
      }
      takenUrls.add(url);
      return [{ url, label, state, mountId }];
    },
  );
};

export const workResultsOf = ({
  rows,
  artifacts,
  known,
  leadText,
  takenUrls,
  ownedUrls,
}: Params): WorkResults => ({
  requests: requestsOf({ rows, known, leadText, takenUrls, ownedUrls }),
  files: changedFilesOf({ rows }),
  artifacts: artifactsOf({ rows, artifacts }),
  isPushed: rows.some((row) => row.story.made.isPushed),
});
