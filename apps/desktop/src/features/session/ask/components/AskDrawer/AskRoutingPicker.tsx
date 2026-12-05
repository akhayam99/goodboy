import { useShallow } from 'zustand/react/shallow';
import { CHAT_PROVIDER_IDS, isChatProvider } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { ChatRouting } from '../../../../conversation/chatRouting';
import { ConversationRoutingPicker } from '../../../../conversation/ConversationRoutingPicker';

type Props = {
  readonly ariaLabel: string;
  readonly routing: ChatRouting;
  readonly onChange: (routing: ChatRouting) => void;
};

export const AskRoutingPicker = ({ ariaLabel, routing, onChange }: Props) => {
  const connected = useAppStore(
    useShallow((state) =>
      state.providers
        .filter((candidate) => candidate.connection === 'connected' && isChatProvider(candidate.id))
        .map((candidate) => candidate.id),
    ),
  );

  return (
    <ConversationRoutingPicker
      ariaLabel={ariaLabel}
      routing={routing}
      providers={connected.length === 0 ? CHAT_PROVIDER_IDS : connected}
      onChange={onChange}
    />
  );
};
