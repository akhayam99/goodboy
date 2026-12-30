import type { VoiceTurnItem, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { EndParams } from '../loop/loopRunTypes';
import { consentAskOf } from './consentAskOf';
import { isReadConnected } from './isReadConnected';
import { newReaderLineOf } from './newReaderLineOf';
import { noReaderLineOf } from './noReaderLineOf';
import { PRIVATE_READS } from './PRIVATE_READS';
import { privateReadOf } from './privateReadOf';
import { readConsentOf } from './readConsentOf';
import { readersOf } from './readersOf';

type Params = {
  readonly get: () => AppStore;
  readonly looks: ReadonlyArray<{ readonly tool: string }>;
  readonly workspaceId: WorkspaceId | null;
  readonly isOpenMic: boolean;
};

type ReadGate = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly end: EndParams;
};

const ASKED = 'Asked for a yes';
const UNREAD = "Couldn't read what you allow, so nothing was read. Ask again.";

export const readGateOf = async ({
  get,
  looks,
  workspaceId,
  isOpenMic,
}: Params): Promise<ReadGate | null> => {
  const readers = readersOf({ state: get(), workspaceId });
  if (readers.length === 0) {
    return null;
  }
  for (const read of new Set(looks.map(({ tool }) => privateReadOf({ tool })))) {
    const consent = read === null ? null : PRIVATE_READS[read].consent;
    if (
      read === null ||
      consent === null ||
      !isReadConnected({ read, state: get(), workspaceId })
    ) {
      continue;
    }
    let raw: string | null;
    try {
      raw = await get().loadSetting(consent.settingKey);
    } catch {
      return {
        items: [],
        end: { status: 'failed', text: UNREAD, outcome: UNREAD, headline: UNREAD },
      };
    }
    const ask = consentAskOf({ consent: readConsentOf({ raw }), readers });
    if (ask.kind === 'none') {
      continue;
    }
    if (ask.kind === 'refused') {
      const closed = noReaderLineOf({ reads: [read] });
      return {
        items: [{ kind: 'answer', markdown: closed, refs: [], asOf: null }],
        end: { status: 'done', text: null, outcome: 'Answered', headline: closed },
      };
    }
    const providers = ask.kind === 'providers' ? ask.providers : [];
    const line = ask.kind === 'switch' ? consent.ask : newReaderLineOf({ read, providers });
    return {
      items: [
        { kind: 'answer', markdown: line, refs: [], asOf: null },
        { kind: 'consent', read, providers, ...(isOpenMic && { isOpenMic }) },
      ],
      end: { status: 'done', text: null, outcome: ASKED, headline: line },
    };
  }
  return null;
};
