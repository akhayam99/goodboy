import type {
  CalendarAccessState,
  CalendarGuestPhoto,
  CalendarGuestPhotosRequest,
} from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';

type PhotosParams = {
  readonly request: CalendarGuestPhotosRequest;
};

export const guestPhotoCommands = {
  accessState: (): Promise<CalendarAccessState> =>
    invokeCommand<CalendarAccessState>('calendar_contacts_access_state'),
  requestAccess: (): Promise<CalendarAccessState> =>
    invokeCommand<CalendarAccessState>('calendar_contacts_request_access'),
  photos: ({ request }: PhotosParams): Promise<ReadonlyArray<CalendarGuestPhoto>> =>
    invokeCommand<ReadonlyArray<CalendarGuestPhoto>>('calendar_guest_photos', { request }),
  openPrivacySettings: (): Promise<void> =>
    invokeCommand<void>('open_privacy_settings', { pane: 'contacts' }),
};
