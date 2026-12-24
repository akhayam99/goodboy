import type { FastEntry } from '../fastTypes';

export const TERMINAL_LOOK_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'script.run',
    phrases: {
      it: ['lancia {script}', 'esegui {script}'],
      en: ['run {script}'],
      es: ['ejecuta {script}'],
      fr: ['lance {script}'],
      de: ['führe {script} aus'],
    },
  },
  {
    commandId: 'script.stop',
    phrases: {
      it: ['ferma lo script {script}'],
      en: ['stop the {script} script'],
    },
  },
  {
    commandId: 'terminal.open',
    phrases: {
      it: ['apri il terminale'],
      en: ['open the terminal'],
      es: ['abre la terminal'],
      fr: ['ouvre le terminal'],
      de: ['öffne das terminal'],
    },
  },
  {
    commandId: 'terminal.newTab',
    phrases: {
      it: ['apri una nuova scheda del terminale'],
      en: ['open a new terminal tab'],
    },
  },
  {
    commandId: 'terminal.press',
    phrases: {
      it: ['premi {keys} nel terminale'],
      en: ['press {keys} in the terminal'],
    },
  },
  {
    commandId: 'project.updateMain',
    phrases: {
      it: ['aggiorna {project} a main', 'fai pull di {project}'],
      en: ['update {project} to main', 'pull main in {project}'],
    },
  },
  {
    commandId: 'dock.open',
    phrases: {
      it: ['apri il pannello {tool}'],
      en: ['open the {tool} panel'],
      es: ['abre el panel {tool}'],
      fr: ['ouvre le panneau {tool}'],
      de: ['öffne das {tool} panel'],
    },
  },
  {
    commandId: 'dock.close',
    phrases: {
      it: ['chiudi il pannello {tool}'],
      en: ['close the {tool} panel'],
    },
  },
  {
    commandId: 'dock.close',
    fixed: { tool: 'terminal' },
    phrases: {
      it: ['chiudi il terminale'],
      en: ['close the terminal'],
    },
  },
  {
    commandId: 'dock.maximize',
    phrases: {
      it: ['massimizza {tool}'],
      en: ['maximize the {tool}'],
    },
  },
  {
    commandId: 'theme.set',
    fixed: { theme: 'light' },
    phrases: {
      it: ['passa al tema chiaro', 'tema chiaro', 'modalità chiara'],
      en: ['switch to the light theme', 'light theme', 'light mode', 'use the light theme'],
      es: ['tema claro', 'modo claro'],
      fr: ['thème clair', 'mode clair'],
      de: ['helles design', 'heller modus'],
    },
  },
  {
    commandId: 'theme.set',
    fixed: { theme: 'dark' },
    phrases: {
      it: ['passa al tema scuro', 'tema scuro', 'modalità scura'],
      en: ['switch to the dark theme', 'dark theme', 'dark mode', 'use the dark theme'],
      es: ['tema oscuro', 'modo oscuro'],
      fr: ['thème sombre', 'mode sombre'],
      de: ['dunkles design', 'dunkler modus'],
    },
  },
  {
    commandId: 'theme.set',
    fixed: { theme: 'system' },
    phrases: {
      it: ['usa il tema di sistema', 'tema di sistema'],
      en: ['use the system theme', 'system theme'],
      es: ['tema del sistema'],
      fr: ['thème du système'],
      de: ['system design'],
    },
  },
  {
    commandId: 'window.translucent',
    fixed: { mode: 'on' },
    phrases: {
      it: ['rendi la finestra traslucida', 'superfici traslucide'],
      en: ['make the window translucent', 'translucent window'],
    },
  },
  {
    commandId: 'window.translucent',
    fixed: { mode: 'off' },
    phrases: {
      it: ['superfici solide', 'rendi la finestra solida'],
      en: ['make the window solid', 'solid surfaces'],
    },
  },
  {
    commandId: 'sidebar.toggle',
    fixed: { mode: 'hide' },
    phrases: {
      it: ['nascondi la sidebar', 'nascondi la barra laterale'],
      en: ['hide the sidebar'],
      es: ['oculta la barra lateral'],
      fr: ['masque la barre latérale'],
      de: ['verstecke die seitenleiste'],
    },
  },
  {
    commandId: 'sidebar.toggle',
    fixed: { mode: 'show' },
    phrases: {
      it: ['mostra la sidebar', 'mostra la barra laterale'],
      en: ['show the sidebar'],
      es: ['muestra la barra lateral'],
      fr: ['affiche la barre latérale'],
      de: ['zeige die seitenleiste'],
    },
  },
  {
    commandId: 'zoom.in',
    phrases: {
      it: ['ingrandisci il testo', 'zoom avanti'],
      en: ['zoom in', 'make the text bigger'],
      es: ['acércate', 'más zoom'],
      fr: ['zoome', 'agrandis le texte'],
      de: ['vergrößern', 'zoom rein'],
    },
  },
  {
    commandId: 'zoom.out',
    phrases: {
      it: ['rimpicciolisci il testo', 'zoom indietro'],
      en: ['zoom out', 'make the text smaller'],
      es: ['aléjate', 'menos zoom'],
      fr: ['dézoome', 'rapetisse le texte'],
      de: ['verkleinern', 'zoom raus'],
    },
  },
  {
    commandId: 'zoom.reset',
    phrases: {
      it: ['azzera lo zoom', 'zoom normale'],
      en: ['reset the zoom', 'reset zoom'],
      es: ['restablece el zoom'],
      fr: ['réinitialise le zoom'],
      de: ['zoom zurücksetzen'],
    },
  },
  {
    commandId: 'zoom.set',
    phrases: {
      it: ['imposta lo zoom al {percent} per cento', 'zoom al {percent} per cento'],
      en: ['set the zoom to {percent} percent', 'zoom to {percent} percent'],
    },
  },
];
