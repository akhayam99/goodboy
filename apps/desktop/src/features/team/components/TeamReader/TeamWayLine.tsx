import { Button } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { TeamWayOffer } from '../../../../store/slices/team/state';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { ownFeedOf } from '../../way/ownFeedOf';
import { teamWayKeyOf } from '../../way/teamWayKeyOf';
import { teamWayOf } from '../../way/teamWayOf';
import { wayOfferLineOf } from '../../way/wayOfferLineOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly offer: TeamWayOffer | null;
  readonly onAccept: () => void;
};

export const TeamWayLine = ({ workspaceId, offer, onAccept }: Props) => {
  const isKnown = useAppStore((state) => {
    const person = ownFeedOf({ state, workspaceId })?.person;
    const raw = person === undefined ? null : state.settings[teamWayKeyOf({ person })];
    return (teamWayOf({ raw: raw ?? null })?.text ?? '') !== '';
  });
  const reader = offer === null ? null : mailReaderOf({ workspaceId });
  if (offer === null || isKnown || reader === null) {
    return null;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
      <span className="min-w-0 flex-1 basis-48 px-1 text-meta text-muted-foreground">
        {wayOfferLineOf({ label: reader.label, count: offer.count })}
      </span>
      <Button
        variant="ghost"
        size="sm"
        onMouseDown={(event) => event.preventDefault()}
        onClick={onAccept}
      >
        Write like me
      </Button>
    </div>
  );
};
