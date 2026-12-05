import { ICON_SIZE } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { AgentKindChip } from '../../../../../../shared/components/AgentKindChip';
import { AttributionLine } from './AttributionLine';

export const AgentRow = () => (
  <section
    aria-label="Implementer"
    className="flex flex-col gap-2 rounded-lg border border-border-soft p-3 motion-safe:animate-fade-in"
  >
    <div className="flex items-center gap-2 text-ui">
      <AgentKindChip kind="implementer" density="bare" />
      <span className="text-row text-foreground">Implementer</span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        Align the list bullets inside the card
      </span>
      <AttributionLine
        provider="anthropic"
        model="Haiku 5.5"
        effort="Low"
        route="CLI login"
        time="59s"
      />
      <Check size={ICON_SIZE.control} className="text-success" aria-label="Done" />
    </div>
    <div className="flex items-center gap-2 text-ui text-muted-foreground">
      <span className="min-w-0 flex-1 truncate">
        Done: bullets inside the card, checks green, 1 commit.
      </span>
      <span className="text-meta tabular-nums">1 file +1 -1</span>
      <span className="text-meta tabular-nums">1 commit</span>
    </div>
  </section>
);
