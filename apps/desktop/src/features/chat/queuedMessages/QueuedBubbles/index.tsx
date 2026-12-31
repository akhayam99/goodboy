import { Button, Notice, PANE_RHYTHM, cn } from '@goodboy/ui';
import { ClampedText } from '../../../../shared/components/ClampedText';
import { RoutingLabel } from '../../../../shared/components/RoutingLabel';
import { countNoun } from '../../../../shared/utils/countNoun';
import { AttachmentStrip } from '../../../attachments/AttachmentStrip';
import type { PendingMessageAction } from '../../../auto/chat/pendingMessageOf';
import type { QueuedRows } from '../queuedRows';
import { QUEUED_ACTION_LABEL } from '../queuedActionLabels';
import { queuedPreviewOf } from '../queuedPreviewOf';
import { ChooseFolderAction } from '../../components/ChooseFolderAction';
import { actionIntentOf } from '../../../actions/actionIntentOf';

type Props = {
  readonly queued: QueuedRows;
  readonly canEdit: boolean;
  readonly retryLabel: string;
};

export const QueuedBubbles = ({ queued, canEdit, retryLabel }: Props) => {
  const { rows: items, failure, onEdit, onRemove, onSendNow, onRetry, onRaiseLimit } = queued;
  const isHandingOff = items.some((item) => item.status === 'sending');
  const actOf: Readonly<Record<PendingMessageAction, (id: string) => void>> = {
    sendNow: onSendNow,
    retry: onRetry,
    raiseLimit: onRaiseLimit,
  };
  return (
    <>
      {items.length === 0 ? null : (
        <ul aria-label="Queued messages" className="flex min-w-0 flex-col gap-default">
          {items.map((item) => {
            const isSending = item.status === 'sending';
            const action = isSending ? null : item.action;
            const isLost = item.status === 'notDelivered';
            const hiddenCount =
              item.content.trim() === '' ? 0 : item.imageCount - item.images.length;
            return (
              <li
                key={item.id}
                data-testid="queued-message-row"
                data-status={item.status}
                data-source={item.source}
                className="flex min-w-0 flex-col items-end gap-1"
              >
                <div
                  className={cn(
                    'flex w-fit min-w-0 flex-col gap-tight rounded-frame bg-muted px-3 py-2 text-prose text-muted-foreground',
                    PANE_RHYTHM.message.user,
                  )}
                >
                  {item.images.length === 0 ? null : (
                    <div data-testid="queued-message-images">
                      <AttachmentStrip
                        items={item.images}
                        railLabel="Images in this message"
                        isEnd
                      />
                    </div>
                  )}
                  <ClampedText text={queuedPreviewOf({ item })}>
                    <p className="whitespace-pre-wrap wrap-anywhere">{queuedPreviewOf({ item })}</p>
                  </ClampedText>
                </div>
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight text-meta text-faint-foreground">
                  {item.override == null ? null : (
                    <RoutingLabel
                      provider={item.override.providerId}
                      model={item.override.model ?? item.override.selection?.key}
                      effort={item.override.selection?.effort}
                      className="max-w-40 shrink-0"
                    />
                  )}
                  {hiddenCount > 0 ? (
                    <span data-testid="queued-message-attachments">
                      {countNoun({ count: item.imageCount, one: 'attachment' })}
                    </span>
                  ) : null}
                  <span
                    data-testid="queued-message-status"
                    className={cn('wrap-anywhere', isLost && 'text-danger')}
                  >
                    {item.reason === null ? item.statusText : `${item.statusText}. ${item.reason}`}
                  </span>
                  <ChooseFolderAction message={item.reason} size="xs" variant="quiet" />
                  {action === null ? null : (
                    <Button
                      variant="quiet"
                      size="xs"
                      disabled={action === 'sendNow' && isHandingOff}
                      onClick={() => actOf[action](item.id)}
                    >
                      {action === 'retry' ? retryLabel : QUEUED_ACTION_LABEL[action]}
                    </Button>
                  )}
                  <Button
                    variant="quiet"
                    size="xs"
                    disabled={!canEdit || isSending}
                    title={canEdit ? undefined : 'Clear the message box to edit'}
                    onClick={() => onEdit(item.id)}
                  >
                    Edit
                  </Button>
                  <Button
                    intent={actionIntentOf({ verb: 'remove' })}
                    variant="quiet"
                    size="xs"
                    disabled={isSending}
                    onClick={() => onRemove(item.id)}
                  >
                    Remove
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {failure === null ? null : (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={failure.title}
          body={failure.message}
        />
      )}
    </>
  );
};
