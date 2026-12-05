import { ChevronDown } from '@goodboy/ui/icons';
import { AnchoredPopover, Button, ICON_SIZE, MENU_MAX_WIDTH, useDropdown } from '@goodboy/ui';
import type { AutoTreeId } from '@goodboy/types';
import { AppMenuList } from '../../../actions/AppMenuList';
import type { LeadCandidate } from '../../../work/sendToLead/leadCandidatesOf';
import { PICK_LEAD_COPY } from '../../pickLeadCopy';

type ChooseParams = {
  readonly treeId: AutoTreeId;
};

type Props = {
  readonly candidates: ReadonlyArray<LeadCandidate>;
  readonly target: LeadCandidate | null;
  readonly onChoose: (params: ChooseParams) => void;
};

export const BrowserPickTarget = ({ candidates, target, onChoose }: Props) => {
  const dropdown = useDropdown({
    width: 'min-w-[200px]',
    maxWidth: MENU_MAX_WIDTH,
    expectedHeight: 200,
    expectedWidth: 240,
  });
  const label =
    target === null ? PICK_LEAD_COPY.newLead : PICK_LEAD_COPY.to({ title: target.title });
  if (candidates.length < 2) {
    return <span className="truncate text-meta text-muted-foreground">{label}</span>;
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="min-w-0"
      trigger={
        <Button
          variant="ghost"
          size="xs"
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
          onClick={dropdown.toggle}
        >
          {label}
          <ChevronDown size={ICON_SIZE.row} aria-hidden />
        </Button>
      }
    >
      <AppMenuList
        label={PICK_LEAD_COPY.chooseLabel}
        onClose={dropdown.close}
        entries={candidates.map((candidate) => ({
          kind: 'item' as const,
          key: candidate.treeId,
          label: `${candidate.title} · ${candidate.stateWord}`,
          hint: candidate.treeId === target?.treeId ? 'Chosen' : null,
          onSelect: () => onChoose({ treeId: candidate.treeId }),
        }))}
      />
    </AnchoredPopover>
  );
};
