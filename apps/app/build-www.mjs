// Builds www/ for the apps: the web game plus the bridge to the phone (native.js).
// Everything goes inside the package, so the apps work offline.
import { cpSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const www = join(here, 'www');

rmSync(www, { recursive: true, force: true });
cpSync(join(here, '../web'), www, { recursive: true });
cpSync(join(here, 'node_modules/@capacitor/core/dist/capacitor.js'), join(www, 'js/capacitor.js'));
cpSync(join(here, 'native.js'), join(www, 'js/native.js'));

const index = join(www, 'index.html'), html = readFileSync(index, 'utf8');
const mark = html.match(/<script src="i18n\/en\.js[^>]*><\/script>/)?.[0];
if (!mark) throw new Error('index.html changed: the place for native.js was not found');
writeFileSync(index, html.replace(mark, `<script src="js/capacitor.js"></script>\n<script src="js/native.js"></script>\n${mark}`));
console.log('www ready:', www);
