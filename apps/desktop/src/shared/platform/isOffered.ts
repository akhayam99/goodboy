import { currentPlatform } from './index';
import { OFFERS, type SystemThing } from './offers';

type Params = {
  readonly thing: SystemThing;
};

export const isOffered = ({ thing }: Params): boolean => OFFERS[thing][currentPlatform()];
