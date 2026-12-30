import type { CardView } from '../../cardViewOf';
import { ConfirmBody } from './ConfirmBody';
import { ConsentBody } from './ConsentBody';
import { FailedBody } from './FailedBody';
import { LineBody } from './LineBody';
import { ListeningBody } from './ListeningBody';
import { NoticeBody } from './NoticeBody';
import { QuestionBody } from './QuestionBody';
import { WordsBody } from './WordsBody';
import { WorkingBody } from './WorkingBody';

type Props = {
  readonly view: CardView;
};

export const CardBody = ({ view }: Props) => {
  if (view.kind === 'listening') {
    return <ListeningBody />;
  }
  if (view.kind === 'live') {
    return <WordsBody said={view.said} pendingWords={view.pendingWords} note={view.note ?? null} />;
  }
  if (view.kind === 'working') {
    return <WorkingBody view={view} />;
  }
  if (view.kind === 'question') {
    return <QuestionBody view={view} />;
  }
  if (view.kind === 'confirm') {
    return <ConfirmBody view={view} />;
  }
  if (view.kind === 'consent') {
    return <ConsentBody view={view} />;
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
