import { createPortal } from 'react-dom';
import { PlaceSkeleton } from '../../../../../shared/components/PlaceSkeleton';
import { useReviewCommentDrawerSlot } from '../../../hooks/useReviewCommentDrawerSlot';

export const RunCommentDrawerLoading = () => {
  const slot = useReviewCommentDrawerSlot();
  if (slot === null) {
    return null;
  }
  return createPortal(<PlaceSkeleton shape="drawer" label="Loading the comment" />, slot);
};
