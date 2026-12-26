import { Suspense, useState } from 'react';
import { useAppStore } from '../../../../../store';
import { closeCard } from '../../../closeCard';
import { endCardStay } from '../../../endCardStay';
import { useCardState } from '../../../hooks/useCardState';
import { useCardStay } from '../../../hooks/useCardStay';
import { useNarrowChat } from '../../../hooks/useNarrowChat';
import { useNoticeInChat } from '../../../hooks/useNoticeInChat';
import { openAssistantChat } from '../../../openAssistantChat';
import { LazyCardKeys } from '../LazyCardKeys';
import { LazyVoiceCard } from '../LazyVoiceCard';

export const VoiceCardHost = () => {
  const card = useCardState();
  const { view, place } = card;
  const [isHovered, setHovered] = useState(false);
  useCardStay({ view, isPaused: isHovered });
  useNarrowChat(card);
  useNoticeInChat({ isPaneOpen: card.isPaneOpen });
  if (view.kind === 'none' || place === null) {
    return null;
  }
  return (
    <div
      data-voice-card-host=""
      data-floating-layer=""
      style={{ right: place.right, bottom: place.bottom }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed z-studio"
    >
      <Suspense fallback={null}>
        <LazyCardKeys view={view} />
        <LazyVoiceCard
          view={view}
          onClose={() => closeCard({ getState: useAppStore.getState, view })}
          onOpen={() => {
            endCardStay({ getState: useAppStore.getState, view });
            openAssistantChat({ isWide: false });
          }}
        />
      </Suspense>
    </div>
  );
};
