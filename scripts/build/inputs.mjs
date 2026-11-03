import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';

export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

export async function requiredFile(root, name) {
 const absolute = path.resolve(root, name);
 if (!absolute.startsWith(path.resolve(root) + path.sep)) throw Error('Build path escapes project: ' + name);
 let current = path.resolve(root);
 for (const part of name.split('/')) {
  current = path.join(current, part);
  const info = await fs.lstat(current).catch(() => { throw Error('Missing required build input: ' + name); });
  if (info.isSymbolicLink()) throw Error('Build input must not traverse a symlink: ' + name);
 }
 const info = await fs.stat(absolute);
 if (!info.isFile()) throw Error('Required build input is not a regular file: ' + name);
 return fs.readFile(absolute);
}

export async function referenceInputs(root) {
 const declaration = JSON.parse(await requiredFile(root, 'scripts/build/reference-inputs.json'));
 if (declaration.schemaVersion !== 1 || !Array.isArray(declaration.files) || !declaration.files.length ||
     Object.keys(declaration).sort().join(',') !== 'files,schemaVersion') throw Error('Unsupported build reference allowlist');
 const assets = {}, bytes = new Map();
 for (const file of [...declaration.files].sort((a,b) => String(a.path) < String(b.path) ? -1 : String(a.path) > String(b.path) ? 1 : 0)) {
  if (Object.keys(file).sort().join(',') !== 'contentType,path,sha256,size' ||
      !/^(?:OPEN-GAME-LICENSE\.txt|(?:compendium|book-options)\.json|books\/[a-z0-9-]+\.json)$/.test(file.path) ||
      !/^[a-f0-9]{64}$/.test(file.sha256) || !Number.isSafeInteger(file.size) || file.size < 1 ||
      file.contentType !== (file.path.endsWith('.json') ? 'application/json; charset=utf-8' : 'text/plain; charset=utf-8')) {
   throw Error('Invalid build reference declaration: ' + file.path);
  }
  if (bytes.has(file.path)) throw Error('Duplicate build reference: ' + file.path);
  const content = await requiredFile(root, 'public/' + file.path);
  if (content.length !== file.size || sha256(content) !== file.sha256) throw Error('Required build reference changed: ' + file.path);
  if (file.path.endsWith('.json')) JSON.parse(content.toString('utf8'));
  bytes.set(file.path, content);
  assets['/' + file.path] = {size:content.length, sha256:sha256(content), contentType:file.contentType};
 }
 return {assets, bytes};
}

export function frontendInputs(outputs) {
 const embedded = {};
 for (const output of [...outputs].sort((a,b) => a.fileName < b.fileName ? -1 : a.fileName > b.fileName ? 1 : 0)) {
  const name = output.fileName;
  if (name !== 'index.html' && !/^assets\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*\.(js|css)$/.test(name)) throw Error('Unauthorized compiler output: ' + name);
  if (embedded['/' + name]) throw Error('Duplicate compiler output: ' + name);
  const value = output.type === 'chunk' ? output.code : output.source;
  const content = typeof value === 'string' ? value : Buffer.from(value).toString('utf8');
  const contentType = name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
  embedded['/' + name] = {text:content,contentType};
 }
 if (!embedded['/index.html'] || !Object.keys(embedded).some(k => k.endsWith('.js'))) throw Error('Required frontend entry or script missing');
 embedded['/'] = embedded['/index.html'];
 return embedded;
}

// These routes are required by the existing frontend, even if someone removes
// them from the maintained delivery allowlist.
export async function requireFrontendReferences(root, assets) {
 const books = JSON.parse(await requiredFile(root, 'src/book-manifest.json'));
 if (!Array.isArray(books) || books.some(book => !/^[a-z0-9-]+$/.test(book.id))) throw Error('Invalid frontend book inventory');
 const required = ['/OPEN-GAME-LICENSE.txt','/compendium.json','/book-options.json',...books.map(book => '/books/' + book.id + '.json')];
 for (const name of required) {
  if (!Object.hasOwn(assets, name)) throw Error('Required frontend reference is not authorized: ' + name);
 }
}

export async function verifyBuildOutput(root, expected) {
 for (const [directory,names] of [['dist',['.openai','server']],['dist/.openai',['hosting.json']],['dist/server',['index.js']]]) {
  const entries = await fs.readdir(path.join(root,directory));
  if (JSON.stringify(entries.sort()) !== JSON.stringify(names)) throw Error('Unexpected production output entries: ' + directory);
 }
 for (const [name,content] of expected) {
  const actual = await requiredFile(root,'dist/' + name);
  if (sha256(actual) !== sha256(content)) throw Error('Production output changed during handoff: ' + name);
 }
}
