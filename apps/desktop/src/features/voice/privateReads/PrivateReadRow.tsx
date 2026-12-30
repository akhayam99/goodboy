import { Button, Switch } from '@goodboy/ui';
import { PRIVATE_READS } from './PRIVATE_READS';
import type { ConsentRead } from './consentReads';
import { providerNamesOf } from './providerNamesOf';
import { readersLineOf } from './readersLineOf';
import type { PrivateReadView } from '../hooks/usePrivateRead';

type Props = {
  readonly read: ConsentRead;
  readonly view: PrivateReadView;
  readonly onTurnedOn?: () => void;
};

type LineParams = Pick<Props, 'read' | 'view'>;

const UNREAD = "Couldn't read this setting.";
const CHECKING = 'Checking your providers.';
const NOBODY_ALLOWED = 'Nobody you allowed is in your order.';

const readsLineOf = ({ read, view }: LineParams): string => {
  if (view.phase === 'failed') {
    return UNREAD;
  }
  if (view.readers.length === 0 && !view.isOrderRead) {
    return CHECKING;
  }
  if (view.readers.length === 0) {
    return view.order.length === 0 ? PRIVATE_READS[read.id].noReader : NOBODY_ALLOWED;
  }
  const line = readersLineOf({ readers: view.readers });
  return view.refused.length === 0
    ? line
    : `${line} Not by ${providerNamesOf({ providers: view.refused })}.`;
};

export const PrivateReadRow = ({ read, view, onTurnedOn }: Props) => {
  const { title, detail } = read.consent;
  const isReady = view.phase === 'ready' && (view.isOn || view.readers.length > 0);
  return (
    <div data-private-read={read.id} className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-start justify-between gap-default">
        <div className="flex min-w-0 flex-col">
          <span className="text-ui text-foreground">{title}</span>
          <span className="text-meta text-muted-foreground">{detail}</span>
        </div>
        <Switch
          ariaLabel={title}
          checked={view.isOn}
          disabled={!isReady}
          isBusy={view.isBusy}
          className="shrink-0"
          onChange={(isNext) => {
            const change = isNext
              ? { kind: 'on' as const, providers: view.readers }
              : { kind: 'off' as const };
            void view.change({ change }).then((isSaved) => {
              if (isSaved && isNext) {
                onTurnedOn?.();
              }
            });
          }}
        />
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <p className="min-w-0 text-meta text-faint-foreground">{readsLineOf({ read, view })}</p>
        {view.phase === 'failed' ? (
          <Button size="sm" variant="ghost" onClick={view.retry}>
            Retry
          </Button>
        ) : null}
      </div>
    </div>
  );
};
