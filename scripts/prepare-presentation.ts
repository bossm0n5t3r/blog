import { cp, mkdir, rm } from 'node:fs/promises';
import path from 'node:path';

// pnpm runs package scripts (including postinstall) from the project root.
const SOURCE_DIR = path.join(process.cwd(), 'node_modules/reveal.js');
const TARGET_DIR = path.join(process.cwd(), 'static/vendor/reveal');

// Only the files loaded by themes/private/assets/presentation/presentation.ts
const FILES: readonly string[] = [
  'dist/reveal.js',
  'dist/reveal.css',
  'dist/theme',
  'dist/plugin/notes.js',
  'LICENSE',
];

async function main() {
  await rm(TARGET_DIR, { recursive: true, force: true });
  await mkdir(TARGET_DIR, { recursive: true });

  for (const file of FILES) {
    await cp(path.join(SOURCE_DIR, file), path.join(TARGET_DIR, file), {
      recursive: true,
    });
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
