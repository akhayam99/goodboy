import { Plus } from '@goodboy/ui/icons';
import { Button, EmptyState, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { placeMeaning } from '../../../../shared/navigation/placeMeaning';

type Props = {
  readonly onStartSession: () => void;
};

export const OverviewEmpty = ({ onStartSession }: Props) => (
  <EmptyState
    icon={CONCEPT_ICONS.impact}
    tone={CONCEPT_TONE.impact}
    title="No finished sessions yet"
    description={`${placeMeaning({ id: 'impact' })} Each finished session adds what it shipped and how long it took.`}
    action={
      <Button variant="secondary" size="sm" onClick={onStartSession}>
        <Plus size={ICON_SIZE.control} aria-hidden />
        New session
      </Button>
    }
    size="page"
    headingLevel={2}
  />
);
