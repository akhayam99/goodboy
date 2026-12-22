import { logRenderCrash } from '../../../../features/bug-report/logRenderCrash';

const LOOP_MARKERS = [
  'Maximum update depth',
  'Minified React error',
  'getSnapshot should be cached',
];

type Params = Readonly<{
  error: unknown;
  where: string;
}>;

export const recordRenderLoop = ({ error, where }: Params): void => {
  if (!(error instanceof Error) || !LOOP_MARKERS.some((marker) => error.message.includes(marker))) {
    return;
  }
  logRenderCrash({ error, componentStack: `caught by the turn pipeline while ${where}` });
};
