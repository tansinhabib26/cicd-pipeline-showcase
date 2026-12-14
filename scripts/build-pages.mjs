// Builds the static demo for GitHub Pages: the dashboard plus the compiled
// alarm rules it imports. The API isn't there, so the page runs in demo mode.
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';

rmSync('_site', { recursive: true, force: true });
mkdirSync('_site/lib', { recursive: true });
cpSync('public', '_site', { recursive: true });
cpSync('dist/domain/alarms.js', '_site/lib/alarms.js');
writeFileSync('_site/.nojekyll', '');
console.log('Static demo written to _site/');
