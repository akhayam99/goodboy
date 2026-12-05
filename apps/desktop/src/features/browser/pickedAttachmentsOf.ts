import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { selectPortRows } from '../../store/slices/monitoring/selectPortRows';
import { OUTPUT_HANDOFF_MIME, type OutputHandoff } from '../../shared/utils/outputHandoff';
import {
  base64ToBlob,
  toStoredAttachment,
  type StoredAttachment,
} from '../attachments/pendingAttachment';
import { browserHost } from './browserHost';
import { elementAttachmentOf } from './elementAttachmentOf';
import { elementFileOf } from './elementFileOf';
import { originOf } from './originOf';
import type { BrowserPickedElement } from './types';

type Params = {
  readonly sessionId: SessionId;
  readonly tabId: string;
  readonly doc: string;
  readonly elements: ReadonlyArray<BrowserPickedElement>;
  readonly pageTitle: string;
  readonly isTabStill: () => boolean;
};

type CropParams = Pick<Params, 'sessionId' | 'tabId' | 'doc' | 'isTabStill'> & {
  readonly element: BrowserPickedElement;
};

type HandoffParams = {
  readonly handoff: OutputHandoff;
};

const storedOf = ({ handoff }: HandoffParams): Promise<StoredAttachment> => {
  const mimeType = handoff.mimeType ?? OUTPUT_HANDOFF_MIME;
  const blob =
    handoff.dataBase64 === undefined
      ? new Blob([handoff.text], { type: mimeType })
      : base64ToBlob({ dataBase64: handoff.dataBase64, mimeType });
  return toStoredAttachment({
    id: crypto.randomUUID(),
    fileName: handoff.fileName,
    mimeType,
    blob,
    relPath: null,
  });
};

const cropOf = async ({
  sessionId,
  tabId,
  doc,
  element,
  isTabStill,
}: CropParams): Promise<string | null> => {
  if (element.rect === null) {
    return null;
  }
  const [taken] = await Promise.allSettled([
    browserHost.elementSnapshot({ tabId, sessionId, doc, rect: element.rect }),
  ]);
  return taken.status === 'fulfilled' && isTabStill() ? taken.value : null;
};

export const pickedAttachmentsOf = async ({
  sessionId,
  tabId,
  doc,
  elements,
  pageTitle,
  isTabStill,
}: Params): Promise<ReadonlyArray<StoredAttachment>> => {
  const [stopped] = await Promise.allSettled([
    browserHost.pick({ tabId, sessionId, op: 'stop', round: 0 }),
  ]);
  const fresh =
    stopped.status === 'fulfilled' &&
    stopped.value.doc === doc &&
    stopped.value.picks.length === elements.length
      ? stopped.value.picks
      : elements;
  const crops = await Promise.all(
    fresh.map((element) => cropOf({ sessionId, tabId, doc, element, isTabStill })),
  );
  const state = useAppStore.getState();
  const rows = selectPortRows(state);
  const processes = state.monitorSnapshot?.processes ?? [];
  const handoffs = fresh.flatMap((element, index) => {
    const origin = originOf({ url: element.url });
    return elementAttachmentOf({
      element,
      pageTitle,
      fileLine: elementFileOf({ element, sessionId, rows, processes }),
      crop: crops[index] ?? null,
      now: Date.now(),
      iconSrc: origin === null ? null : (state.browserFavicons[origin] ?? null),
    });
  });
  return Promise.all(handoffs.map((handoff) => storedOf({ handoff })));
};
