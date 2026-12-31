export type AskedSaveKind = 'save' | 'send' | 'reply' | 'publish';

type ListParams = {
  readonly lines: ReadonlyArray<string>;
};

const setOf = ({ lines }: ListParams): ReadonlySet<string> =>
  new Set(lines.flatMap((line) => line.split(' ')));

export const SAVE_VERBS: Readonly<Record<AskedSaveKind, ReadonlySet<string>>> = {
  save: setOf({
    lines: [
      'add put write save update edit change attach insert fill set',
      'metti mettilo mettila mettili mettile mettere metta aggiungi aggiungilo aggiungila',
      'aggiungili aggiungile aggiungere aggiunga scrivi scrivilo scrivila scrivere scriva salva',
      'salvalo salvala salvare aggiorna aggiornalo aggiornala aggiornare modifica modificalo',
      'modificala modificare allega allegalo allegala allegali allegale allegare inserisci',
      'inseriscilo inseriscila inserire compila compilalo compilare',
      'pon ponlo ponla poner anade anadir agrega agregalo agregala agregar escribe escribelo',
      'escribir guardar guardalo guardala actualiza actualizar adjunta adjuntalo adjuntar',
      'mets mettez mettre ecris ecrivez ecrire joins joindre ajoute ajoutez ajouter enregistre',
      'enregistrez enregistrer sauvegarde sauvegarder',
      'fuge setze hange schreibe schreib schreiben speichere speichern aktualisiere',
      'aktualisieren bearbeite bearbeiten hinzufugen',
      'coloque coloca colocar ponha adicione adicionar acrescente escreva escrever salve salvar',
      'atualize atualizar anexe anexar',
    ],
  }),
  send: setOf({
    lines: [
      'send invia inviare invialo inviala inviagli manda mandare mandalo mandala',
      'envia enviar envialo enviala enviale envoie envoyez envoyer',
      'sende senden schick schicke envie',
    ],
  }),
  reply: setOf({
    lines: [
      'reply comment respond rispondi rispondere commenta commentare responde responder',
      'reponds repondez repondre commente commenter antworte antworten kommentiere responda',
    ],
  }),
  publish: setOf({
    lines: [
      'publish post pubblica pubblicare pubblicalo pubblicala publica publicar publicalo',
      'publie publiez publier veroffentliche veroffentlichen publique',
    ],
  }),
};

export const OPENING_VERBS = setOf({
  lines: [
    'open go take look read find copy use pick',
    'apri aprire vai prendi leggi trova copia usa guarda',
    'abre ve toma lee busca usa',
    'ouvre ouvrez va prends lis trouve copie utilise',
    'offne geh nimm lies finde kopiere nutze',
    'abra pegue leia encontre copie',
  ],
});
