import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WEBSITE_DIRECTORY } from '../paths.mjs';

export const pictureUrl = ({ relativePath }) =>
  pathToFileURL(resolve(WEBSITE_DIRECTORY, relativePath)).href;
