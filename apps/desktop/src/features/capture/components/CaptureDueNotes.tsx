import { formatClock } from '../../../shared/utils/time/formatClock';
import type { ClockAmbiguity } from '../parse/captureParseTypes';

type Props = {
  readonly dueAt: number | null;
  readonly clockAmbiguity: ClockAmbiguity | null;
  readonly isDueMoved: boolean;
};

export const CaptureDueNotes = ({ dueAt, clockAmbiguity, isDueMoved }: Props) => (
  <>
    {clockAmbiguity === null || dueAt === null ? null : (
      <p className="text-meta text-warning">
        {`${formatClock({ at: clockAmbiguity.morningAt })} or ${formatClock({ at: clockAmbiguity.eveningAt })}? Saved as ${formatClock({ at: dueAt })}.`}
      </p>
    )}
    {isDueMoved ? (
      <p className="text-meta text-warning">That time has passed, so it moved to the next day.</p>
    ) : null}
  </>
);
