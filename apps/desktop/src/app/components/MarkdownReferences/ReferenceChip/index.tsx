import { useCallback } from 'react';
import type { StableReference } from '@goodboy/ui/markdown-references';
import { useAppStore } from '../../../../store';
import { useCurrentSession } from '../../../../store/slices/sessions/selectors';
import { AskChip } from '../../../../features/session/ask/components/AskDrawer/AskChip';
import { askHandleOfReference, type AskHandle } from '../../../../features/session/ask/askHandles';
import { openReference } from '../openReference';
import { isReferenceResolved } from '../referenceTarget';

type Props = StableReference;

export const ReferenceChip = ({ kind, id, label }: Props) => {
  const session = useCurrentSession();
  const sessionId = session?.id ?? null;
  const handle = askHandleOfReference({ reference: { kind, id, label } });
  const isResolved = useAppStore((state) =>
    sessionId === null || handle === null
      ? false
      : isReferenceResolved({ state, sessionId, handle }),
  );
  const open = useCallback(
    (opened: AskHandle): void => {
      if (sessionId !== null) {
        openReference({ sessionId, handle: opened });
      }
    },
    [sessionId],
  );
  if (sessionId === null || handle === null) {
    return label;
  }
  return <AskChip sessionId={sessionId} handle={handle} onOpen={isResolved ? open : null} />;
};
