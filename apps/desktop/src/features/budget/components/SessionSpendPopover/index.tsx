import { NAMES } from '../../../../shared/utils/names';
import { Button, Eyebrow, PopoverPin, formatUsd, formatUsdPrecise, Tooltip } from '@goodboy/ui';
import type { SessionBudget, SessionId } from '@goodboy/types';
import type { SessionSpendBreakdown } from '../../sessionSpendByAgent';
import { SpendLimitRow } from './SpendLimitRow';
import { AgentSpendList } from './AgentSpendList';

type Props = {
  readonly sessionId: SessionId;
  readonly spend: SessionSpendBreakdown;
  readonly limit: SessionBudget | null;
  readonly isEditing: boolean;
  readonly onEditingChange: (isEditing: boolean) => void;
  readonly onOpenImpact: () => void;
};

export const SessionSpendPopover = ({
  sessionId,
  spend,
  limit,
  isEditing,
  onEditingChange,
  onOpenImpact,
}: Props) => (
  <>
    <PopoverPin edge="start" className="flex items-end justify-between gap-2 px-4 pb-1 pt-4">
      <div className="flex flex-col gap-1">
        <Eyebrow label={NAMES.spend} />
        <Tooltip content={formatUsdPrecise(spend.totalUsd)}>
          <span className="text-title tabular-nums text-foreground">
            {formatUsd(spend.totalUsd)}
          </span>
        </Tooltip>
      </div>
      <span className="text-meta text-muted-foreground">this session</span>
    </PopoverPin>
    <div className="flex flex-col gap-4 px-4 py-3">
      <SpendLimitRow
        sessionId={sessionId}
        totalUsd={spend.totalUsd}
        limit={limit}
        isEditing={isEditing}
        onEditingChange={onEditingChange}
      />
      <AgentSpendList agents={spend.agents} />
      {spend.contextUsd > 0 ? (
        <p className="text-meta text-faint-foreground">
          {`Keeping context up to date: ${formatUsd(spend.contextUsd)}`}
        </p>
      ) : null}
    </div>
    <PopoverPin edge="end" className="flex items-center px-3 py-2">
      <Button variant="ghost" size="sm" onClick={onOpenImpact}>
        Open in Impact
      </Button>
    </PopoverPin>
  </>
);
