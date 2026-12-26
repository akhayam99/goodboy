import { StatusDot, type ListboxOption } from '@goodboy/ui';
import type { Session, SessionId, SessionProjectMount, SessionStageInfo } from '@goodboy/types';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { knownStageOf } from '../../../session/session-stage';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';

type Params = {
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<string, SessionStageInfo>>;
  readonly mounts: Readonly<Record<string, ReadonlyArray<SessionProjectMount>>>;
  readonly projectNames: ReadonlyMap<string, string>;
  readonly nowMs: number;
};

const ACTIVE_GROUP = 'Active';
const RECENT_GROUP = 'Recent';

const byRecency = (a: Session, b: Session): number => b.updatedAt.localeCompare(a.updatedAt);

export const sessionPickerOptions = ({
  sessions,
  infos,
  mounts,
  projectNames,
  nowMs,
}: Params): ReadonlyArray<ListboxOption<SessionId>> => {
  const isDone = (session: Session): boolean => infos[session.id]?.stage === 'done';
  const optionOf = (session: Session, group: string): ListboxOption<SessionId> => {
    const { label, tone } = knownStageOf({ info: infos[session.id] });
    const names = (mounts[session.id] ?? [])
      .map((mount) => projectNames.get(mount.projectId) ?? '')
      .filter((name) => name !== '');
    const age = formatAge({ from: session.updatedAt, now: nowMs });
    return {
      value: session.id,
      label: sessionTitle({ session }),
      group,
      leading: <StatusDot tone={tone} pulsing={infos[session.id]?.stage === 'running'} />,
      meta: [label, age].filter((part) => part !== '').join(' · '),
      ...(names.length > 0 && { description: names.join(', '), keywords: names.join(' ') }),
    };
  };
  const active = sessions
    .filter((session) => !isDone(session))
    .sort(byRecency)
    .map((session) => optionOf(session, ACTIVE_GROUP));
  const recent = sessions
    .filter((session) => isDone(session))
    .sort(byRecency)
    .map((session) => optionOf(session, RECENT_GROUP));
  return [...active, ...recent];
};
