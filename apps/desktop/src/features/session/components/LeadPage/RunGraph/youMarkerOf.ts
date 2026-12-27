import type { SpineRowData } from '@goodboy/ui/run-spine';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { youMarkerIdOf } from './youMarkerIdOf';
import { ASSISTANT_NAME } from '@goodboy/core/voice';
import { messageAuthorOf } from '../../../../../shared/utils/assistantPart/messageAuthorOf';
import { formatClock } from '../../../../../shared/utils/time/formatClock';

type Params = {
  readonly view: AutoTreeView;
  readonly requestIndex: number;
};

export const youMarkerOf = ({ view, requestIndex }: Params): SpineRowData => {
  const sent = [...(view.requests ?? [])].sort(
    (first, second) => first.createdAt - second.createdAt,
  );
  const message = requestIndex === 0 ? null : (sent[requestIndex - 1] ?? null);
  const at = message === null ? view.tree.createdAt : message.createdAt;
  const text = message === null ? view.rootAsk : message.text;
  const clock = formatClock({ at });
  const { isAssistant, words } = messageAuthorOf({ text: text?.trim() ?? '' });
  const author = isAssistant ? ASSISTANT_NAME : 'You';
  return {
    id: youMarkerIdOf({ requestIndex }),
    lane: 0,
    parentId: null,
    state: 'done',
    isSettled: true,
    isMarker: true,
    number: '',
    stateWord: '',
    title: words === '' ? `${author} · ${clock}` : `${author} · ${clock} · ${words}`,
    mark: null,
    head: null,
    news: null,
    action: null,
    story: null,
  };
};
