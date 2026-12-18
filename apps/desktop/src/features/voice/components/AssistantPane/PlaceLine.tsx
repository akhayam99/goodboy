import type { VoiceTurnPlace } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { openFocusRef } from '../../openFocusRef';

type Props = {
  readonly place: VoiceTurnPlace;
  readonly label: string;
};

export const PlaceLine = ({ place, label }: Props) => {
  const ref = place.refs[0];
  if (ref === undefined) {
    return <span className="truncate">{label}</span>;
  }
  return (
    <Button
      variant="quiet"
      size="sm"
      aria-label={`Open ${label}`}
      data-assistant-place=""
      onClick={() => openFocusRef({ ref })}
    >
      {label}
    </Button>
  );
};
