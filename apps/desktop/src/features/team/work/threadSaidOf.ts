import type { HandleTable } from '@goodboy/core/voice';
import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { cleanAnswerText } from '../../mail/work/cleanAnswerText';
import { hasForeignLink } from '../../mail/work/hasForeignLink';
import { mailAnswerRecordOf } from '../../mail/work/mailAnswerRecordOf';
import type { MailCodeCheck } from '../../mail/work/mailChatTypes';
import { mailCheckOfferOf } from '../../mail/work/mailCheckOfferOf';
import type { LookNeed, LookOffer } from './threadLookTypes';
import { threadNeedsOf } from './threadNeedsOf';

type Params = {
  readonly answer: string;
  readonly allowed: string;
  readonly offer: LookOffer;
  readonly handles: HandleTable<ResolvedValue>;
  readonly done: ReadonlySet<string>;
  readonly isCodeOnPress: boolean;
  readonly isLast: boolean;
};

type ThreadSaid = {
  readonly answer: string | null;
  readonly needs: ReadonlyArray<LookNeed>;
  readonly check: MailCodeCheck | null;
  readonly isCheckRefused: boolean;
};

const MAX_ANSWER = 1500;

export const threadSaidOf = ({
  answer,
  allowed,
  offer,
  handles,
  done,
  isCodeOnPress,
  isLast,
}: Params): ThreadSaid | null => {
  const record = mailAnswerRecordOf({ answer });
  if (record === null) {
    return null;
  }
  const said = record['answer'];
  const text =
    typeof said === 'string'
      ? cutText({ text: cleanAnswerText({ text: said }), max: MAX_ANSWER })
      : '';
  const asked = record['needs'];
  const needs = threadNeedsOf({ asked, offer, handles }).filter(
    (need) => !done.has(JSON.stringify(need)),
  );
  const isAsking = Array.isArray(asked) && asked.length > 0;
  if (text === '' && (isLast || !isAsking)) {
    return null;
  }
  if (hasForeignLink({ text, allowed })) {
    return null;
  }
  const account = isCodeOnPress && offer.projects.length > 0 ? record['check'] : null;
  const check = mailCheckOfferOf({ account });
  return {
    answer: text === '' ? null : text,
    needs,
    check,
    isCheckRefused: check === null && typeof account === 'string' && account.trim() !== '',
  };
};
