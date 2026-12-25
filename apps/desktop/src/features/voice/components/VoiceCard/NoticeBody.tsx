import type { NoticeCard } from '../../cardViewOf';
import { useNoteSeen } from '../../hooks/useNoteSeen';
import { MicSettingsButton } from '../MicSettingsButton';
import { DownloadBody } from './DownloadBody';

type Props = {
  readonly view: NoticeCard;
};

export const NoticeBody = ({ view }: Props) => {
  useNoteSeen({ text: view.line });
  if (view.id === 'downloading') {
    return <DownloadBody />;
  }
  return (
    <div className="flex min-w-0 flex-col items-start gap-default">
      <p className="line-clamp-3 text-prose text-foreground">{view.line}</p>
      {view.action === 'openSettings' ? <MicSettingsButton /> : null}
    </div>
  );
};
