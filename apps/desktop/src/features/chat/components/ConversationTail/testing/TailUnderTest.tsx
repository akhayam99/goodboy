import { useState, type ComponentProps } from 'react';
import { ConversationTail } from '..';

type Props = Omit<ComponentProps<typeof ConversationTail>, 'slot' | 'queued'>;

export const TailUnderTest = (props: Props) => {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  return (
    <>
      <div ref={setSlot} data-chat-tail="" />
      <ConversationTail {...props} slot={slot} queued={null} />
    </>
  );
};
