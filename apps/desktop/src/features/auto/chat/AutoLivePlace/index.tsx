import { useKeptPlace } from '../../../decisions/decisionSurfaces';
import type { AutoLiveRowFacts } from '../autoLiveRowOf';
import { AutoLiveRowView } from '../AutoLiveRowView';

type Props = {
  readonly place: string;
  readonly facts: AutoLiveRowFacts | null;
};

export const AutoLivePlace = ({ place, facts }: Props) => {
  const isPlaceKept = useKeptPlace({ place, isShown: facts !== null });
  if (facts !== null) {
    return <AutoLiveRowView facts={facts} />;
  }
  return isPlaceKept ? <div aria-hidden className="min-h-7" /> : null;
};
