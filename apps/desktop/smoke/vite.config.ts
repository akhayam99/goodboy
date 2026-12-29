import { defineConfig, mergeConfig, type Plugin } from 'vite';
import appConfig from '../vite.config';

const driverTag = (): Plugin => ({
  name: 'goodboy-smoke-driver',
  transformIndexHtml: {
    order: 'pre',
    handler: () => [
      { tag: 'script', attrs: { type: 'module', src: '/smoke/driver.ts' }, injectTo: 'body' },
    ],
  },
});

export default defineConfig((env) =>
  mergeConfig(appConfig(env), {
    plugins: [driverTag()],
    build: { outDir: 'smoke/dist', emptyOutDir: true },
  }),
);
