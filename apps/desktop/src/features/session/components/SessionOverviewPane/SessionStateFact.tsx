import { cn, ICON_SIZE, SentenceWord, Tooltip, tintClasses } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { cachedStageInfoOf } from '../../../../store/slices/session-view/cachedStageInfoOf';
import { sentenceCase } from '../../../../shared/utils/sentenceCase';
import { useStateWordCard } from '../../hooks/useStateWordCard';
import { attentionWordsOf, describeSessionStage } from '../../session-stage';
import { openStateWord } from '../../stateWord/openStateWord';
import { stateWordTargetOf } from '../../stateWord/stateWordTargetOf';

type Props = {
  readonly session: Session;
};

export const SessionStateFact = ({ session }: Props) => {
  const info = useAppStore((state) => cachedStageInfoOf({ state, session }));
  const canOpen = useAppStore((state) => stateWordTargetOf({ state, session, info }) !== null);
  const card = useStateWordCard({ session, info });
  const { icon: Icon, label, reason, tone } = describeSessionStage(info);
  const words =
    info.attention === null
      ? sentenceCase({ text: label })
      : attentionWordsOf({ reason: info.attention, counts: info });
  const isSaid = card !== null || reason.toLowerCase() === words.toLowerCase();
  const text = (
    <span className="block max-w-56 overflow-x-clip text-ellipsis whitespace-nowrap">{words}</span>
  );
  return (
    <Tooltip content={isSaid ? null : reason}>
      <span
        data-session-state={info.stage}
        className={cn(
          'flex shrink-0 items-center gap-1',
          tone === 'neutral' ? 'text-muted-foreground' : tintClasses(tone).text,
        )}
      >
        <Icon size={ICON_SIZE.control} aria-hidden />
        {canOpen ? (
          <SentenceWord tone={tone} card={card} onPress={() => void openStateWord({ session })}>
            {text}
          </SentenceWord>
        ) : (
          text
        )}
      </span>
    </Tooltip>
  );
};
