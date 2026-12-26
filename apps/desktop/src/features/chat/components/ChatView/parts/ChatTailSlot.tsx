import type { Ref } from 'react';

type Props = {
  readonly slotRef: Ref<HTMLLIElement>;
};

export const ChatTailSlot = ({ slotRef }: Props) => (
  <li
    ref={slotRef}
    data-chat-tail=""
    className="flex min-w-0 list-none flex-col gap-default empty:hidden"
  />
);
