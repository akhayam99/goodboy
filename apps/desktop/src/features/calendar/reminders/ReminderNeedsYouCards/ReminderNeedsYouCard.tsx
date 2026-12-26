import type { ReminderId } from '@goodboy/types';
import { WaitingCard } from '../../../../shared/components/BoardCard/WaitingCard';

type Props = {
  readonly reminderId: ReminderId;
  readonly title: string;
  readonly context: string | null;
  readonly words: string;
  readonly onOpen: () => void;
};

export const ReminderNeedsYouCard = ({ reminderId, title, context, words, onOpen }: Props) => (
  <div data-board-card={reminderId} className="flex shrink-0">
    <WaitingCard
      label={`Open ${title}, reminder`}
      onOpen={onOpen}
      dataAttributes={{ 'data-needs-you-reminder': reminderId }}
      title={title}
      projects={context ?? ''}
      words={words}
      tone="warning"
    />
  </div>
);
