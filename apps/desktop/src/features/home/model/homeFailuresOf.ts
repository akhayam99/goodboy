import type { useHomeModel } from '../hooks/useHomeModel';

type Params = {
  readonly model: Pick<ReturnType<typeof useHomeModel>, 'calendar' | 'traceRead' | 'pickUp'>;
};

type Failure = Readonly<{
  text: string;
  retry: () => void;
}>;

export const homeFailuresOf = ({
  model: { calendar, traceRead, pickUp },
}: Params): ReadonlyArray<Failure> => {
  const isSourcesFailed = !calendar.isConnected && calendar.sourcesError !== null;
  const isDayFailed = calendar.isConnected && calendar.loaded.status === 'failed';
  return [
    ...(traceRead.status === 'failed'
      ? [{ text: "What happened can't be read.", retry: traceRead.retry }]
      : []),
    ...(pickUp.read.status === 'failed'
      ? [{ text: "Where the sessions stand can't be read.", retry: pickUp.read.retry }]
      : []),
    ...(isSourcesFailed || isDayFailed
      ? [
          {
            text: "The calendar can't be read.",
            retry: isSourcesFailed ? calendar.retrySources : calendar.retry,
          },
        ]
      : []),
  ];
};
