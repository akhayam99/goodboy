import { dispatchWindowEvent } from '../../shared/lib/dispatchWindowEvent';

export const requestSessionImport = () => {
  dispatchWindowEvent({ name: 'goodboy:import-session' });
};
