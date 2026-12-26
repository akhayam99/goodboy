import {
  brandId,
  type IsoDateTime,
  type MountId,
  type MountPullRequestLink,
  type PullRequestHost,
  type Session,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';

export const BOARD_CROWD_SESSIONS = 60;

const STAMP = brandId<IsoDateTime>({ value: new Date(Date.now() - 3_600_000).toISOString() });

const LONG_TITLE =
  'Keep one ledger entry per webhook delivery when the processor retries the same event after a timeout in Cascadia';

const LONG_BRANCH = 'hl/keep-one-ledger-entry-per-webhook-delivery-after-a-processor-timeout';

const HOSTS: ReadonlyArray<PullRequestHost> = ['github', 'gitlab', 'bitbucket'];

const REPOSITORIES = ['payments-api', 'notify-relay', 'ledger-core'];

type CopyParams = {
  readonly index: number;
};

type LinkParams = {
  readonly mount: SessionProjectMount;
  readonly host: PullRequestHost;
  readonly number: number;
};

const linkOf = ({ mount, host, number }: LinkParams): MountPullRequestLink => ({
  id: `mock-board-crowd-link-${number}`,
  mountId: mount.mountId,
  provider: host,
  host: `${host}.example.invalid`,
  repoSlug: `harborline/${mount.mountName}`,
  prNumber: number,
  headBranch: mount.branch,
  baseBranch: 'main',
  url: `https://${host}.example.invalid/harborline/${mount.mountName}/${number}`,
  state: 'open',
  snapshot: null,
  mergedHeadSha: null,
  mergedAt: null,
  lastObservedAt: STAMP,
  createdAt: STAMP,
  updatedAt: STAMP,
});

export const seedBoardCrowd = (): void => {
  const state = useAppStore.getState();
  const templates = state.sessions;
  const [template] = templates;
  if (template === undefined) {
    return;
  }
  const templateMount = state.sessionProjectMounts[template.id]?.[0];
  if (templateMount === undefined) {
    return;
  }
  const copyOf = ({ index }: CopyParams) => {
    const source = templates[index % templates.length] ?? template;
    const sessionId = brandId<SessionId>({ value: `mock-board-crowd-${index}` });
    const isReview = index % 5 === 0;
    const isLong = index % 7 === 0;
    const names = isReview ? REPOSITORIES.slice(0, 1 + ((index / 5) % 3)) : [];
    const mounts = (state.sessionProjectMounts[source.id] ?? []).slice(0, 1);
    const owned = (
      isReview ? names.map((mountName) => ({ ...templateMount, mountName })) : mounts
    ).map((mount, order): SessionProjectMount => ({
      ...mount,
      sessionId,
      mountId: brandId<MountId>({ value: `mock-board-crowd-${index}-${order}` }),
      branch: isLong ? LONG_BRANCH : mount.branch,
    }));
    const session: Session = {
      ...(isReview ? { ...template, state: { kind: 'idle', lastActivityAt: STAMP } } : source),
      id: sessionId,
      goal: isLong ? LONG_TITLE : source.goal,
    };
    const links = isReview
      ? owned.map((mount, order) =>
          linkOf({
            mount,
            host: HOSTS[(index / 5) % HOSTS.length] ?? 'github',
            number: 400 + index * 3 + order,
          }),
        )
      : [];
    return { source, session, mounts: owned, links, isReview };
  };
  const copies = Array.from({ length: BOARD_CROWD_SESSIONS - templates.length }, (_, index) =>
    copyOf({ index }),
  );
  useAppStore.setState({
    sessions: [...templates, ...copies.map((copy) => copy.session)],
    sessionProjectMounts: {
      ...state.sessionProjectMounts,
      ...Object.fromEntries(copies.map((copy) => [copy.session.id, copy.mounts])),
    },
    sessionPhaseRuns: {
      ...state.sessionPhaseRuns,
      ...Object.fromEntries(
        copies.map((copy) => [
          copy.session.id,
          copy.isReview
            ? []
            : (state.sessionPhaseRuns[copy.source.id] ?? []).map((agent) => ({
                ...agent,
                sessionId: copy.session.id,
              })),
        ]),
      ),
    },
    sessionOpenQuestions: {
      ...state.sessionOpenQuestions,
      ...Object.fromEntries(
        copies.map((copy) => [
          copy.session.id,
          copy.isReview
            ? []
            : (state.sessionOpenQuestions[copy.source.id] ?? []).map((question) => ({
                ...question,
                sessionId: copy.session.id,
              })),
        ]),
      ),
    },
    mountPrLinks: {
      ...state.mountPrLinks,
      ...Object.fromEntries(
        copies.flatMap((copy) => copy.links.map((link) => [link.mountId, link])),
      ),
    },
  });
};
