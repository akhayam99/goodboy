const COUNTS =
  /^(?:CI|TZ|LANG|LC_\w+|GITHUB_ACTIONS|RATCHET_\w+|NODE_(?:ENV|OPTIONS)|VITE\w*|ESLINT_\w+|RUST\w*|CARGO_\w+|GOODBOY_(?:UPDATE|SEED|CONSOLE|SCENE|PLANTED|FOLDER|E2E)\w*|VOICE_EVAL_\w+|DOC_(?:REFS|BUDGET)_ROOT|GOODBOY_FIGURES_PATH|FEATURE_DOCS_ROOT)$/;
const PLACES = ['CARGO_TARGET_DIR', 'CARGO_HOME'];

export const envThatCounts = ({ env }) =>
  Object.entries(env)
    .filter(([name]) => COUNTS.test(name) && !PLACES.includes(name))
    .map(([name, value]) => `${name}=${value}`)
    .sort();
