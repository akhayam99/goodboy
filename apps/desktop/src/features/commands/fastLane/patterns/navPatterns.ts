import type { FastEntry } from '../fastTypes';
import { SPOKEN_ASSISTANT_NAMES } from '../../../voice/SPOKEN_ASSISTANT_NAMES';

const OPEN_FIDO_AS_HEARD: ReadonlyArray<string> = ['aprifido', 'aprefido'];

export const NAV_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'place.open',
    phrases: {
      it: ['apri {place}', 'vai {place}', 'portami {place}', 'mostrami {place}'],
      en: ['open {place}', 'go to {place}', 'show me {place}', 'take me to {place}'],
      es: ['abre {place}', 've {place}', 'muestra {place}', 'llévame {place}'],
      fr: ['ouvre {place}', 'va {place}', 'montre {place}', 'emmène-moi {place}'],
      de: ['öffne {place}', 'gehe zu {place}', 'zeige {place}', 'bring mich zu {place}'],
    },
  },
  {
    commandId: 'settings.open',
    phrases: {
      it: ['apri le impostazioni {section}', 'portami alle impostazioni {section}'],
      en: [
        'open the {section} settings',
        'open settings {section}',
        'go to the {section} settings',
      ],
      es: ['abre los ajustes de {section}', 'abre los ajustes {section}'],
      fr: ['ouvre les réglages {section}', 'ouvre les paramètres {section}'],
      de: ['öffne die einstellungen {section}', 'öffne einstellungen {section}'],
    },
  },
  {
    commandId: 'session.lens',
    aliases: { tab: 'lens' },
    phrases: {
      it: ['apri la scheda {tab}', 'vai al {tab}', 'mostra la scheda {tab}'],
      en: ['show the {tab} tab', 'open the {tab} tab', 'go to the {tab} tab'],
      es: ['muestra la pestaña {tab}', 'abre la pestaña {tab}'],
      fr: ["montre l'onglet {tab}", "ouvre l'onglet {tab}"],
      de: ['zeige den tab {tab}', 'öffne den tab {tab}'],
    },
  },
  {
    commandId: 'search.run',
    phrases: {
      it: ['cerca {query}', 'trova {query}'],
      en: ['search for {query}', 'search {query}', 'find {query}'],
      es: ['busca {query}', 'buscar {query}'],
      fr: ['cherche {query}', 'recherche {query}'],
      de: ['suche {query}', 'suche nach {query}'],
    },
  },
  {
    commandId: 'palette.open',
    phrases: {
      it: ['apri cerca o esegui', 'apri la ricerca'],
      en: ['open search or run', 'open the palette'],
    },
  },
  {
    commandId: 'assistant.open',
    phrases: {
      it: [
        ...SPOKEN_ASSISTANT_NAMES.flatMap((name) => [`apri ${name}`, `apri la chat di ${name}`]),
        ...OPEN_FIDO_AS_HEARD,
      ],
      en: SPOKEN_ASSISTANT_NAMES.flatMap((name) => [`open ${name}`, `open the ${name} chat`]),
    },
  },
  {
    commandId: 'nav.back',
    phrases: {
      it: ['torna indietro', 'indietro'],
      en: ['go back', 'back'],
      es: ['vuelve atrás', 'atrás'],
      fr: ['reviens en arrière', 'retour'],
      de: ['geh zurück', 'zurück'],
    },
  },
  {
    commandId: 'nav.forward',
    phrases: {
      it: ['vai avanti', 'avanti'],
      en: ['go forward', 'forward'],
      es: ['ve adelante', 'adelante'],
      fr: ['va en avant', 'avance'],
      de: ['geh vor', 'vorwärts'],
    },
  },
];
