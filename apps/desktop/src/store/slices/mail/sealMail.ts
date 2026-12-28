import { mailUidKeyOf } from '../../../features/mail/view/mailUidKeyOf';
import type { SliceDeps } from '../../slice-types';
import type { SealMailParams } from './types';

export const sealMail =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ message, lock }: SealMailParams): void =>
    set((state) => {
      const key = mailUidKeyOf({ message });
      const next = state.mailSealed[key] === 'certain' ? 'certain' : lock;
      return { mailSealed: { ...state.mailSealed, [key]: next } };
    });
