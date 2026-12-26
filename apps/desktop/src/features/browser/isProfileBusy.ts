import { toCommandError } from '../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

export const isProfileBusy = ({ error }: Params): boolean =>
  toCommandError(error).message === 'profile-busy';
