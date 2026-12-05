import { PageSkeleton, useSkeletonGate, type FramePage } from '@goodboy/ui';
import { PLACE_SKELETON_BODIES, type PlaceShape } from './placeSkeletonBodies';

type Props = {
  readonly shape: PlaceShape;
  readonly label: string;
  readonly page?: FramePage;
};

export const PlaceSkeleton = ({ shape, label, page }: Props) => {
  const phase = useSkeletonGate({ gateKey: label, isLoaded: false });
  if (phase !== 'skeleton') {
    return null;
  }
  if (page === undefined) {
    return (
      <div
        role="status"
        aria-label={label}
        data-place-skeleton={shape}
        className="flex min-h-0 min-w-0 flex-1 flex-col motion-safe:animate-layer-in"
      >
        {PLACE_SKELETON_BODIES[shape]}
      </div>
    );
  }
  return (
    <div
      data-place-skeleton={shape}
      className="flex min-h-0 min-w-0 flex-1 flex-col motion-safe:animate-layer-in"
    >
      <PageSkeleton page={page} label={label}>
        {PLACE_SKELETON_BODIES[shape]}
      </PageSkeleton>
    </div>
  );
};
