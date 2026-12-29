import assert from 'assert';
import { execFile } from 'child_process';
import fs from 'fs';
import { matchesLibc } from 'install-optional';
import os from 'os';
import path from 'path';
import url from 'url';

// `node -e` defines require and __filename as globals, which a dual build must not mistake for its own CJS module scope
const __dirname = path.dirname(typeof __filename !== 'undefined' ? __filename : url.fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..', '..');
const nodeVersion = process.versions.node.split('.');
const major = +nodeVersion[0];
const minor = +nodeVersion[1];
const canImportESM = major > 13 || (major === 13 && minor >= 2) || (major === 12 && minor >= 17);

function expectedValue(callback: (err: Error | null, value?: string) => void) {
  // the libc lookup only runs on Linux, so the platform is pinned to reach it from any host (detect-libc needs Node 8)
  const platform = process.platform;
  if (major >= 8) Object.defineProperty(process, 'platform', { value: 'linux' });
  try {
    callback(null, String(matchesLibc('pkg-musl')));
  } finally {
    Object.defineProperty(process, 'platform', { value: platform });
  }
}

function evalScript(script: string, cwd: string, callback: (err?: Error) => void, cleanup?: () => void) {
  expectedValue((err, expected) => {
    if (err) return callback(err);
    const env = process.env;
    execFile(process.execPath, ['-e', script], { cwd, env, encoding: 'utf8' } as object, (execErr, stdout, stderr) => {
      try {
        if (execErr) return callback(new Error(`${execErr.message}\n${stderr}`));
        assert.equal(String(stdout).trim().split('\n').pop(), expected);
        callback();
      } catch (e) {
        callback(e as Error);
      } finally {
        if (cleanup) cleanup();
      }
    });
  });
}

const BODY = "if (+process.versions.node.split('.')[0] >= 8) Object.defineProperty(process, 'platform', { value: 'linux' }); console.log(m.matchesLibc('pkg-musl'));";

// matchesLibc loads detect-libc on Linux, and detect-libc needs Node 8; Node below 4 runs it in a worker on a newer Node
(major >= 4 && major < 8 ? describe.skip : describe)('node -e', () => {
  it('cjs build by name', (done) => {
    evalScript(`var m = require('install-optional'); ${BODY}`, root, done);
  });

  if (!canImportESM) return;

  it('esm build by name', (done) => {
    evalScript(`import('install-optional').then(function (m) { ${BODY} })`, root, done);
  });

  it('esm build from a directory with no node_modules above it', (done) => {
    // the eval's global require resolves from the cwd, so the cwd must be outside this repository
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'install-optional-'));
    const specifier = url.pathToFileURL(path.join(root, 'dist/esm/index.js')).href;
    evalScript(`import(${JSON.stringify(specifier)}).then(function (m) { ${BODY} })`, cwd, done, () => {
      fs.rmdirSync(cwd);
    });
  });
});
