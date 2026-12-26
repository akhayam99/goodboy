import { useMemo } from 'react';
import { ObjectOverflowMenu } from '../../actions/ObjectOverflowMenu';
import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { meetingDetailMarkdownOf } from '../meetingDetailMarkdownOf';
import { meetingTargetOf } from '../meetingTargetOf';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly onDelete: () => void;
};

export const MeetingActions = ({ detail, onDelete }: Props) => {
  const states = useAppStore((current) => current.meetingsList);
  const target = useMemo(
    () =>
      meetingTargetOf({
        state: detail.state,
        states,
        markdownOf: () => meetingDetailMarkdownOf({ detail }),
        onDelete,
      }),
    [detail, onDelete, states],
  );
  return target === null ? null : <ObjectOverflowMenu label="Meeting actions" target={target} />;
};
