const NAME_TEMPLATE = 'goodboy:verb-noun';
const WINDOW_EVENT = /^goodboy:[a-z]/;
const ID_SUFFIX = /:<.*$/;
const CODE_SPAN = /`([^`\s]+)`/g;

const spansOf = ({ text }) => [...text.matchAll(CODE_SPAN)].map(([, name]) => name);

const namesOn = ({ line }) => {
  const nameCell = line.startsWith('|') ? line.split('|')[1] : '';
  return [
    ...spansOf({ text: nameCell }),
    ...spansOf({ text: line }).filter((name) => WINDOW_EVENT.test(name)),
  ].map((name) => name.replace(ID_SUFFIX, ''));
};

export const deadEventLines = ({ path, doc, knownNames }) =>
  doc
    .split('\n')
    .flatMap((line, index) =>
      [...new Set(namesOn({ line }))]
        .filter((name) => name !== NAME_TEMPLATE && !knownNames.has(name))
        .map(
          (name) =>
            `${path}:${index + 1} no code has the event "${name}": take its row out or write its name of today`,
        ),
    );
