import { Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONFIRM_EXPIRED } from '../../confirmExpired';
import { useNoteSeen } from '../../hooks/useNoteSeen';

export const ListenLine = () => {
  const note = useAppStore((state) => state.voiceListenNote);
  useNoteSeen({ text: note?.text ?? null });
  if (note === null || note.text === CONFIRM_EXPIRED) {
    return null;
  }
  if (note.isFault) {
    return <Notice tone="danger" placement="inline" role="alert" title={note.text} />;
  }
  return (
    <p role="status" data-listen-note="" className="text-meta text-faint-foreground">
      {note.text}
    </p>
  );
};
