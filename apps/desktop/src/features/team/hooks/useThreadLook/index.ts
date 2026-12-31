import { useCallback, useEffect, useRef } from 'react';
import { useToast } from '../../../../shared/components/Toast';
import { askKeyOf } from '../../../../shared/dock/askKeyOf';
import { lookKeyOf } from '../../../../shared/dock/lookKeyOf';
import type { AskRefusal } from '../../../../shared/dock/openAsks';
import { useOpenAsk } from '../../../../shared/hooks/useOpenAsk';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailCheckProjectsOf } from '../../../mail/work/mailCheckProjectsOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { isThreadBusy } from '../../bug/isThreadBusy';
import type { TeamThreadText } from '../../work/teamChatTypes';
import type { TeamAsideDoor } from '../useTeamAside';
import type { TeamColumn } from '../useTeamColumn';

type Params = TeamThreadText & {
  readonly isWholeRead: boolean;
  readonly isReading: boolean;
  readonly lookAsks: number;
  readonly aside: Pick<TeamAsideDoor, 'open'>;
  readonly column: Pick<TeamColumn, 'sheet'>;
};

export type ThreadLook = {
  readonly canLook: boolean;
  readonly isHeld: boolean;
  readonly look: () => void;
};

const NOT_STARTED = "Couldn't look into it";
const FORM_OPEN = 'A task or a session is open beside this thread. Close it, then look into it.';

export const useThreadLook = ({
  isWholeRead,
  isReading,
  lookAsks,
  aside,
  column,
  ...text
}: Params): ThreadLook => {
  const { workspaceId, thread } = text;
  const key = teamThreadKeyOf({ workspaceId, ...thread });
  const isBusy = useAppStore((state) => isThreadBusy({ turns: state.teamChats[key] ?? [] }));
  const projectCount = useAppStore((state) => state.projects.length);
  const canLook =
    projectCount > 0 &&
    mailReaderOf({ workspaceId }) !== null &&
    mailCheckProjectsOf({ workspaceId }).length > 0;
  const takenAsks = useRef(0);
  const { showToast } = useToast();

  const press = async (): Promise<AskRefusal | null> => {
    if (column.sheet !== null) {
      return { reason: FORM_OPEN };
    }
    const { pressThreadLook } = await import('../../bug/pressThreadLook');
    const refusal = pressThreadLook({ ...text, isWholeRead });
    if (refusal === null) {
      aside.open();
    }
    return refusal;
  };
  const pressNow = useRef(press);
  pressNow.current = press;
  const look = useCallback((): void => {
    void pressNow.current().then((refusal) => {
      if (refusal !== null) {
        showToast({ kind: 'warning', title: NOT_STARTED, message: refusal.reason });
      }
    });
  }, [showToast]);
  useOpenAsk({
    key: lookKeyOf({ askKey: askKeyOf({ kind: 'thread', key }) }),
    press,
  });
  useEffect(() => {
    if (lookAsks < takenAsks.current) {
      takenAsks.current = lookAsks;
    }
    if (isReading || lookAsks === takenAsks.current) {
      return;
    }
    takenAsks.current = lookAsks;
    look();
  }, [lookAsks, isReading, look]);

  return { canLook: canLook && isWholeRead, isHeld: isBusy || column.sheet !== null, look };
};
