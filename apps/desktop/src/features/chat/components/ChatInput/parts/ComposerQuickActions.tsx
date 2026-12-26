import { QuickActionsPopover } from '../../../../quick-actions/QuickActionsPopover';
import type { useChatPrefix } from '../hooks/useChatPrefix';

type Props = {
  readonly prefix: ReturnType<typeof useChatPrefix>;
};

export const ComposerQuickActions = ({ prefix }: Props) =>
  prefix.popoverOpen ? (
    <QuickActionsPopover
      items={prefix.filteredQuickItems}
      emptyHint={prefix.quickEmptyHint}
      onSelect={prefix.onQuickActionSelect}
      onDismiss={prefix.dismissPopover}
    />
  ) : null;
