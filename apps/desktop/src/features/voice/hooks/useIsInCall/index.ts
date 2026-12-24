import { useCallChipRecorderStore } from '../../../calendar/chip/callChipRecorderStore';
import { useCallPresenceStore } from '../../../calendar/chip/callPresenceStore';
import { isRecorderActive } from '../../../calendar/chip/isRecorderActive';

export const useIsInCall = (): boolean => {
  const isRecording = useCallChipRecorderStore(
    ({ snapshot }) => snapshot !== null && isRecorderActive({ snapshot }),
  );
  const isCalling = useCallPresenceStore(
    ({ snapshot }) =>
      snapshot?.isWatching === true &&
      snapshot.families.some((family) => family.phase === 'present'),
  );
  return isRecording || isCalling;
};
