import type { AnyVoiceCommand } from '../voiceCommand';
import { calendarStepCommand } from './calendarStepCommand';

export const CALENDAR_NEXT: AnyVoiceCommand = calendarStepCommand({
  id: 'calendar.next',
  direction: 1,
  phrases: {
    it: ['vai avanti nel calendario', 'mostra la prossima settimana'],
    en: ['go forward in the calendar', 'show next week'],
    es: ['avanza en el calendario'],
    fr: ['avance dans le calendrier'],
    de: ['im Kalender vor'],
  },
});
