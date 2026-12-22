import { ArrowRight } from '@goodboy/ui/icons';
import { ICON_SIZE, InteractiveRow, ToneBar, TruncatedText } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { ObjectMenuTrigger } from '../../../actions/ObjectMenuTrigger';

type Props = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly context: string;
  readonly reason: string;
  readonly meta: string;
  readonly onOpen: () => void;
};

export const NeedsYouCard = ({ sessionId, title, context, reason, meta, onOpen }: Props) => (
  <ObjectMenuTrigger target={{ kind: 'session', sessionId }} anchorKey={`needs-you:${sessionId}`}>
    {(menu) => (
      <InteractiveRow
        label={`Open ${title}, ${reason}`}
        isSelected={false}
        onOpen={onOpen}
        radius="lg"
        menu={menu}
        dataAttributes={{ 'data-needs-you-card': sessionId }}
        frameClassName="flex w-full shrink-0 flex-col border border-border-soft bg-elevated text-foreground shadow-sm hover:border-border"
        className="flex min-h-0 flex-1 flex-col gap-tight p-default text-left select-none"
      >
        <ToneBar tone="warning" density="card" />
        <span className="flex min-w-0 flex-col gap-0.5">
          {context === '' ? null : (
            <TruncatedText data-slot="card-context" className="text-meta text-muted-foreground">
              {context}
            </TruncatedText>
          )}
          <TruncatedText lines={2} className="text-ui text-foreground">
            {title}
          </TruncatedText>
        </span>
        <span className="flex min-h-5 min-w-0 items-start gap-2 text-meta text-faint-foreground">
          <TruncatedText data-slot="card-facts" lines={2} className="min-w-0 flex-1 tabular-nums">
            {meta}
          </TruncatedText>
          <span className="flex h-5 shrink-0 items-center">
            <ArrowRight size={ICON_SIZE.row} aria-hidden />
          </span>
        </span>
      </InteractiveRow>
    )}
  </ObjectMenuTrigger>
);
