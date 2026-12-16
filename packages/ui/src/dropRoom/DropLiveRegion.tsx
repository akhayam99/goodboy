import { useEffect, useSyncExternalStore } from 'react';
import { dropLiveStore } from './dropLiveStore';

export const DropLiveRegion = () => {
  const text = useSyncExternalStore(
    (listener) => dropLiveStore.subscribe({ listener }),
    dropLiveStore.get,
  );
  useEffect(() => () => dropLiveStore.say({ text: '' }), []);
  return (
    <p data-drop-live="" role="status" aria-live="polite" className="sr-only">
      {text}
    </p>
  );
};
