import { Notice } from '@goodboy/ui';
import { useAppStore } from '../../../../store';

export const ListenLine = () => {
  const note = useAppStore((state) => state.voiceListenNote);
  if (note === null) {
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
