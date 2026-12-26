import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SessionId } from '@goodboy/types';
import { useCurrentSession } from '../../../store';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { AskedAction } from '../../actions/components/AskedAction';
import { useActionControls } from '../../actions/useActionControls';
import type { ObjectTarget } from '../../actions/types';
import { ArmedActionPopover } from '../../../shared/components/HeaderConfirm/ArmedActionPopover';
import { useShowToast } from '../../../shared/components/Toast/useShowToast';
import { ARCHIVE_REQUEST_EVENT } from '../archiveRequest';
import { archiveRequestOf } from '../archiveRequestOf';
import { ARCHIVE_FIRST_REASON, DELETE_WAITS_LINE } from '../deleteSessionCopy';

type Asked = {
  readonly sessionId: SessionId;
  readonly nonce: number;
};

type AskParams = {
  readonly sessionId: SessionId;
};

type Listener = (event: Event) => void;

export const SessionArchiveBridge = () => {
  const session = useCurrentSession();
  const sessionId = session?.id ?? null;
  const showToast = useShowToast();
  const [asked, setAsked] = useState<Asked | null>(null);
  const target = useMemo<ObjectTarget | null>(
    () => (sessionId === null ? null : { kind: 'session', sessionId }),
    [sessionId],
  );
  const controls = useActionControls({ target, scopeKey: sessionId });

  useShortcut('session.archive', () => {
    if (session === null) {
      return;
    }
    controls.trigger({
      actionId: session.archivedAt == null ? 'session.archive' : 'session.restore',
    });
  });

  const ask = useCallback(({ sessionId: wanted }: AskParams) => {
    setAsked((before) => ({ sessionId: wanted, nonce: (before?.nonce ?? 0) + 1 }));
  }, []);

  const onRequest = useCallback<Listener>(
    (event) => {
      const request = archiveRequestOf({ event });
      if (request === null) {
        return;
      }
      if (!request.isOffer) {
        ask(request);
        return;
      }
      showToast({
        kind: 'info',
        title: ARCHIVE_FIRST_REASON,
        message: DELETE_WAITS_LINE,
        action: { label: 'Archive', onClick: () => ask(request) },
      });
    },
    [ask, showToast],
  );

  useEffect(() => {
    window.addEventListener(ARCHIVE_REQUEST_EVENT, onRequest);
    return () => window.removeEventListener(ARCHIVE_REQUEST_EVENT, onRequest);
  }, [onRequest]);

  const confirming = controls.confirming;
  return (
    <>
      <ArmedActionPopover
        armed={confirming === null ? null : { action: confirming, run: () => controls.confirm() }}
        onClose={controls.cancel}
        trigger={() => <span aria-hidden className="fixed bottom-4 right-4 size-0" />}
      />
      {asked === null ? null : (
        <AskedAction
          key={asked.nonce}
          target={{ kind: 'session', sessionId: asked.sessionId }}
          scopeKey={asked.sessionId}
          actionId="session.archive"
        />
      )}
    </>
  );
};
