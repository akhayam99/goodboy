import type { AnyVoiceCommand } from '../voiceCommand';
import { calendarStepCommand } from './calendarStepCommand';

export const CALENDAR_PREVIOUS: AnyVoiceCommand = calendarStepCommand({
  id: 'calendar.previous',
  direction: -1,
  phrases: {
    it: ['torna indietro nel calendario', 'mostra la settimana scorsa'],
    en: ['go back in the calendar', 'show last week'],
    es: ['retrocede en el calendario'],
    fr: ['recule dans le calendrier'],
    de: ['im Kalender zurück'],
  },
});
