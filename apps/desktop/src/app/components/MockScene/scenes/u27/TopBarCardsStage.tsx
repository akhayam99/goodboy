import { FactCard } from '@goodboy/ui';
import { usageCardOf } from '../../../../../features/chat/components/ProviderUsagePill/usageCardOf';

const TRIGGER_CLASSES =
  'inline-flex h-7 items-center justify-center rounded-md border border-border-soft px-2 text-meta text-muted-foreground';

export const TopBarCardsStage = () => (
  <div
    data-testid="top-bar-cards-stage"
    className="grid w-132 grid-cols-1 items-start gap-6 rounded-lg border border-border-soft bg-subtle p-6 pb-72"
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
  </div>
);
