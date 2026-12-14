import { Skeleton, useSkeletonGate } from '@goodboy/ui';

type Props = {
  readonly label: string;
};

export const WidgetSkeleton = ({ label }: Props) => {
  const phase = useSkeletonGate({ gateKey: label, isLoaded: false });
  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className="flex min-w-0 flex-1 flex-col gap-tight"
    >
      {phase === 'skeleton' ? (
        <>
          <Skeleton className="h-3 w-3/5" />
          <Skeleton className="h-2.5 w-2/5" />
        </>
      ) : null}
    </div>
  );
};
