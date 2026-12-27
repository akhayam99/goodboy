import { ListGridRow, StateDot, TruncatedText } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';
import { openWait } from './openWait';
import { waitObjectOf } from './waitObjectOf';
import type { WaitRow } from './waitRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly wait: WaitRow;
};

export const ActivityWaitRow = ({ sessionId, wait }: Props) => {
  const { id, title, detail, item } = wait;
  return (
    <ObjectMenuTrigger target={waitObjectOf({ sessionId, item })} anchorKey={`wait:${id}`}>
      {(menu) => (
        <ListGridRow
          ariaLabel={detail === '' ? title : `${title}, ${detail}`}
          isSelected={false}
          rowKey={id}
          rowHeight={detail === '' ? 32 : 'stack'}
          onContextMenu={menu.onContextMenu}
          onKeyDown={menu.onKeyDown}
          onSelect={() => openWait({ sessionId, item })}
          cells={{
            byKey: {
              state: <StateDot state="needsYou" label="Waiting" />,
              title: (
                <span className="flex min-w-0 flex-1 flex-col">
                  <TruncatedText className="min-w-0">{title}</TruncatedText>
                  {detail === '' ? null : (
                    <TruncatedText className="min-w-0 text-meta text-muted-foreground">
                      {detail}
                    </TruncatedText>
                  )}
                </span>
              ),
              action: 'Open',
              age: null,
            },
          }}
        />
      )}
    </ObjectMenuTrigger>
  );
};
