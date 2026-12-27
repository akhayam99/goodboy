import { Button, Notice } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import type { GoalOffer } from '../../hooks/useGoalOffer';

type Props = {
  readonly offer: GoalOffer;
};

export const GoalOfferRow = ({ offer }: Props) => (
  <Notice
    tone="info"
    placement="row"
    icon={CONCEPT_ICONS.goal}
    title={`Write the title and goal from ${offer.label}`}
    body={offer.title}
    actions={
      <>
        <Button size="sm" variant="quiet" onClick={offer.dismiss}>
          {NAMES.notNow}
        </Button>
        <Button size="sm" variant="secondary" onClick={offer.write}>
          Write title and goal
        </Button>
      </>
    }
  />
);
