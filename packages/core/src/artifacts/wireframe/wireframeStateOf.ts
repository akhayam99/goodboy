import { ownValue } from '../../ownValue';
import type { WireframeScreen, WireframeScreenState } from './schema';

type Params = {
  readonly screen: WireframeScreen;
  readonly state: string | null;
};

export const wireframeStateOf = ({ screen, state }: Params): WireframeScreenState | null =>
  state === null ? null : (ownValue({ table: screen.states ?? {}, key: state }) ?? null);
