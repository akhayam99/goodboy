import { ListenBars } from '../ListenButton/ListenBars';

export const ListeningBody = () => (
  <div className="flex min-w-0 items-center gap-default text-ui text-muted-foreground">
    <ListenBars size={16} aria-hidden className="shrink-0 text-danger" />
    <span>Listening</span>
  </div>
);
