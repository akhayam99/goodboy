import type { CardView } from '../../cardViewOf';
import { ConfirmBody } from './ConfirmBody';
import { FailedBody } from './FailedBody';
import { LineBody } from './LineBody';
import { ListeningBody } from './ListeningBody';
import { NoticeBody } from './NoticeBody';
import { QuestionBody } from './QuestionBody';
import { WordsBody } from './WordsBody';

type Props = {
  readonly view: CardView;
};

export const CardBody = ({ view }: Props) => {
  if (view.kind === 'listening') {
    return <ListeningBody />;
  }
  if (view.kind === 'live') {
    return (
      <WordsBody
        said={view.said}
        pendingWords={view.pendingWords}
        note={view.note ?? null}
        isWorking={false}
      />
    );
  }
  if (view.kind === 'working') {
    return <WordsBody said={view.said} pendingWords="" note={null} isWorking />;
  }
  if (view.kind === 'question') {
    return <QuestionBody view={view} />;
  }
  if (view.kind === 'confirm') {
    return <ConfirmBody view={view} />;
  }
  if (view.kind === 'failed') {
    return <FailedBody view={view} />;
  }
  if (view.kind === 'notice') {
    return <NoticeBody view={view} />;
  }
  if (view.kind === 'none') {
    return null;
  }
  return <LineBody view={view} />;
};
