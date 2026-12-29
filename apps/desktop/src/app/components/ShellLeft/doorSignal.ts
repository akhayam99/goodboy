import { countTextOf } from '@goodboy/ui';
import { needsYouText } from '../../../shared/utils/needsYouText';
type DoorTone = 'danger' | 'warning' | 'neutral';

export type DoorSignal = {
  readonly count: number;
  readonly isWarning: boolean;
  readonly isUnread: boolean;
  readonly fact: string;
  readonly tone?: DoorTone;
  readonly countText?: string;
};

type InboxParams = {
  readonly kind: 'inbox';
  readonly count: number;
  readonly hasUnread?: undefined;
  readonly reasons?: undefined;
  readonly tone?: undefined;
  readonly quietCount?: undefined;
  readonly quietReasons?: undefined;
};

type ChatParams = {
  readonly kind: 'chat';
  readonly count: number;
  readonly hasUnread: boolean;
  readonly reasons?: undefined;
  readonly tone?: undefined;
  readonly quietCount?: undefined;
  readonly quietReasons?: undefined;
};

type TeamParams = {
  readonly kind: 'team';
  readonly count: number;
  readonly hasUnread: boolean;
  readonly reasons?: undefined;
  readonly tone?: undefined;
  readonly quietCount?: undefined;
  readonly quietReasons?: undefined;
};

type BoardParams = {
  readonly kind: 'board';
  readonly count: number;
  readonly tone: 'danger' | 'warning' | null;
  readonly reasons: ReadonlyArray<string>;
  readonly quietCount: number;
  readonly quietReasons: ReadonlyArray<string>;
  readonly hasUnread?: undefined;
};

type ConnectionsParams = {
  readonly kind: 'connections';
  readonly reasons: ReadonlyArray<string>;
  readonly count?: undefined;
  readonly hasUnread?: undefined;
  readonly tone?: undefined;
  readonly quietCount?: undefined;
  readonly quietReasons?: undefined;
};

type Params = InboxParams | ChatParams | TeamParams | BoardParams | ConnectionsParams;

type FactParams = {
  readonly lead: string;
  readonly reasons: ReadonlyArray<string>;
};

const factOf = ({ lead, reasons }: FactParams): string =>
  reasons.length === 0 ? lead : `${lead}: ${reasons.join(', ')}`;

export const doorSignalOf = ({
  kind,
  count,
  hasUnread,
  reasons,
  tone,
  quietCount,
  quietReasons,
}: Params): DoorSignal | undefined => {
  if (kind === 'board') {
    if (count === 0 && quietCount === 0) {
      return undefined;
    }
    if (count === 0) {
      return {
        count: 0,
        isWarning: false,
        isUnread: false,
        tone: 'neutral',
        fact: factOf({
          lead: `${quietCount} to look at`,
          reasons: quietReasons,
        }),
      };
    }
    return {
      count,
      isWarning: true,
      isUnread: false,
      tone: tone ?? 'warning',
      countText: countTextOf({ count }),
      fact: factOf({ lead: needsYouText({ count, unit: 'sessions' }), reasons }),
    };
  }
  if (kind === 'connections') {
    const [onlyReason] = reasons;
    if (onlyReason === undefined) {
      return undefined;
    }
    return {
      count: reasons.length,
      isWarning: true,
      isUnread: false,
      tone: 'warning',
      fact:
        reasons.length === 1 ? onlyReason : factOf({ lead: `${reasons.length} need you`, reasons }),
    };
  }
  if (kind === 'team') {
    if (count === 0) {
      return undefined;
    }
    return {
      count,
      isWarning: false,
      isUnread: hasUnread,
      fact: hasUnread ? `${count} for you, unread` : `${count} for you`,
    };
  }
  if (kind === 'inbox') {
    if (count === 0) {
      return undefined;
    }
    return { count, isWarning: false, isUnread: true, fact: `${count} new` };
  }
  if (count > 0) {
    return { count, isWarning: false, isUnread: false, fact: `${count} running` };
  }
  if (hasUnread) {
    return { count: 0, isWarning: false, isUnread: true, fact: 'unread' };
  }
  return undefined;
};
