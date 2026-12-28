import { mailUidKeyOf } from '../../../features/mail/view/mailUidKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { SealMailParams } from './types';

export const sealMail =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ message }: SealMailParams): void =>
    set((state) => ({
      mailSealed: { ...state.mailSealed, [mailUidKeyOf({ message })]: true },
    }));
