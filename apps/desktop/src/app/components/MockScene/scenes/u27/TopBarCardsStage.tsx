import { FactCard } from '@goodboy/ui';
import type { BaseDivergence } from '@goodboy/types';
import { usageCardOf } from '../../../../../features/chat/components/ProviderUsagePill/usageCardOf';
import { repoEntryCardOf } from '../../../../../features/workspace/components/RepoEntry/repoEntryCardOf';
import { repoEntryFactsOf } from '../../../../../features/workspace/components/RepoEntry/repoEntryFactsOf';

type ReportParams = {
  readonly state: BaseDivergence['state'];
  readonly behind: number;
};

const reportOf = ({ state, behind }: ReportParams): BaseDivergence => ({
  state,
  base: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
});

const REPOS = repoEntryFactsOf({
  entries: [
    {
      project: { name: 'payments-api' },
      report: reportOf({ state: 'behind', behind: 3 }),
    },
    {
      project: { name: 'ledger-core' },
      report: reportOf({ state: 'diverged', behind: 2 }),
    },
    {
      project: { name: 'notify-relay' },
      report: reportOf({ state: 'up-to-date', behind: 0 }),
    },
  ],
});

const TRIGGER_CLASSES =
  'inline-flex h-7 items-center justify-center rounded-md border border-border-soft px-2 text-meta text-muted-foreground';

export const TopBarCardsStage = () => (
  <div
    data-testid="top-bar-cards-stage"
    className="grid w-264 grid-cols-2 items-start gap-6 rounded-lg border border-border-soft bg-subtle p-6 pb-72"
  >
    <FactCard
      isOpen
      card={usageCardOf({
        provider: 'anthropic',
        spentUsd: 72.4,
        capUsd: 100,
        pctUsed: 72,
        reset: 'Nov 1',
      })}
    >
      <span className={TRIGGER_CLASSES}>28% left</span>
    </FactCard>
    <FactCard isOpen card={repoEntryCardOf({ facts: REPOS, repoCount: 3 })}>
      <span className={TRIGGER_CLASSES}>2 repos behind</span>
    </FactCard>
  </div>
);
