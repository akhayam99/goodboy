import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { CHORD_PLACE_ORDER } from '../../../shared/navigation/destinations';
import { openDestination } from '../../../shared/navigation/openDestination';
import { useAppStore } from '../../../store';

type Params = {
  readonly openSettings: () => void;
};

type PositionParams = {
  readonly position: number;
};

export const usePlaceShortcuts = ({ openSettings }: Params): void => {
  const openPlace = ({ position }: PositionParams): void => {
    const id = CHORD_PLACE_ORDER[position];
    if (id === undefined) {
      return;
    }
    if (id === 'settings') {
      openSettings();
      return;
    }
    if (useAppStore.getState().currentWorkspaceId === null) {
      return;
    }
    openDestination({ id });
  };

  useShortcut('place.1', () => openPlace({ position: 0 }));
  useShortcut('place.2', () => openPlace({ position: 1 }));
  useShortcut('place.3', () => openPlace({ position: 2 }));
  useShortcut('place.4', () => openPlace({ position: 3 }));
  useShortcut('place.5', () => openPlace({ position: 4 }));
  useShortcut('place.6', () => openPlace({ position: 5 }));
  useShortcut('place.7', () => openPlace({ position: 6 }));
  useShortcut('place.8', () => openPlace({ position: 7 }));
  useShortcut('place.9', () => openPlace({ position: 8 }));
  useShortcut('place.10', () => openPlace({ position: 9 }));
};
