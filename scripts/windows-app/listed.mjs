export const listed = ({ processes }) =>
  processes.map(({ id, name }) => `${name} ${id}`).join(', ');
