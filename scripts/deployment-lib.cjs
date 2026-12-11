const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const htmlParser = require('parse5');
const cssParser = require('css-tree');
const jsParser = require('acorn');

const ROOT = path.resolve(__dirname, '..');
const GENERATOR = 'yiwen-cloudflare-pack-v1';
const MANIFEST = 'deployment-manifest.json';
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function config(root = ROOT) {
  const value = JSON.parse(fs.readFileSync(path.join(root, 'deployment.config.json'), 'utf8'));
  if (value.schemaVersion !== 1 || value.repository !== 'yu-husn/yiwen-rpg' || value.branch !== 'main' ||
      value.githubUrl !== 'https://yu-husn.github.io/yiwen-rpg/' || !Array.isArray(value.additionalAssets) ||
      value.additionalAssets.some(name => typeof name !== 'string')) throw Error('Invalid deployment configuration');
  return value;
}

function gitState(root) {
  const git = args => cp.execFileSync('git', ['-C', root, ...args], {encoding: 'utf8'}).trim();
  const commit = git(['rev-parse', 'HEAD']);
  if (!/^[a-f0-9]{40}$/.test(commit)) throw Error('Cannot identify the Git commit');
  if (process.env.WORKERS_CI_COMMIT_SHA && process.env.WORKERS_CI_COMMIT_SHA !== commit) throw Error('Build commit differs from Cloudflare Git trigger');
  return {commit, dirty: Boolean(git(['status', '--porcelain', '--untracked-files=all'])),
    tracked: new Set(git(['ls-files', '-z']).split('\0').filter(Boolean))};
}

function safeName(name) {
  if (!/^[A-Za-z0-9_][A-Za-z0-9_./-]*$/.test(name) || path.isAbsolute(name) ||
      name.split('/').some(part => !part || part === '.' || part === '..' || part.startsWith('.'))) throw Error('Unsafe asset path: ' + name);
  return name;
}

function readFile(root, name, tracked) {
  safeName(name);
  if (name.split('/').some(part => ['qa', 'archive', 'node_modules', 'scripts', 'references', 'cloudflare-dist'].includes(part))) throw Error('Non-public asset path: ' + name);
  if (!tracked.has(name)) throw Error('Public asset must be explicitly tracked in Git: ' + name);
  const filename = path.resolve(root, name);
  if (!filename.startsWith(root + path.sep) || fs.realpathSync(filename) !== filename ||
      fs.lstatSync(filename).isSymbolicLink() || !fs.statSync(filename).isFile()) throw Error('Asset must be a regular project file: ' + name);
  const data = fs.readFileSync(filename);
  if (data.length > 25 * 1024 * 1024) throw Error('Asset exceeds 25 MiB: ' + name);
  return data;
}

function reference(from, value) {
  value = value.trim();
  if (!value || value.startsWith('#') || /^data:/i.test(value)) return null;
  if (/^(?:[A-Za-z][A-Za-z0-9+.-]*:|\/)/.test(value)) throw Error('Asset must use a portable relative URL: ' + value);
  const decoded = decodeURIComponent(value.split(/[?#]/)[0]);
  if (decoded.includes('\\')) throw Error('Invalid asset URL');
  return safeName(path.posix.normalize(path.posix.join(path.posix.dirname(from), decoded)));
}

function headerRules(source) {
  const rules = []; let current;
  for (const line of source.split(/\r?\n/)) {
    if (line.length > 2000) throw Error('Header rule line is too long');
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      if (!/^\/[A-Za-z0-9_/*.-]*$/.test(line)) throw Error('Unsupported header path');
      current = {pattern: line, headers: []}; rules.push(current);
    } else {
      if (!current) throw Error('Header without a path');
      const match = line.trim().match(/^([A-Za-z0-9-]+):\s*(.+)$/);
      const detach = line.trim().match(/^!\s+([A-Za-z0-9-]+)$/);
      if (detach) current.headers.push([detach[1].toLowerCase(), null]);
      else if (match) current.headers.push([match[1].toLowerCase(), match[2]]);
      else throw Error('Invalid header directive');
    }
  }
  if (!rules.length || rules.length > 100) throw Error('Invalid number of header rules');
  return rules;
}

function expectedHeaders(rules, pathname) {
  const result = {};
  for (const rule of rules) {
    const regex = '^' + rule.pattern.split('*').map(part => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$';
    if (!new RegExp(regex).test(pathname)) continue;
    for (const [key, value] of rule.headers) {
      if (value === null) delete result[key];
      else result[key] = result[key] ? result[key] + ', ' + value : value;
    }
  }
  return result;
}

function collect(inputRoot = ROOT) {
  const root = fs.realpathSync(inputRoot), settings = config(root), git = gitState(root);
  const files = new Map();
  function add(name, extensions) {
    if (!name) return;
    if (extensions && !extensions.includes(path.posix.extname(name))) throw Error('Unexpected asset type: ' + name);
    if (!files.has(name)) files.set(name, readFile(root, name, git.tracked));
  }
  for (const name of ['index.html', 'build-info.json', 'THIRD_PARTY.txt', '_headers', ...settings.additionalAssets]) add(name);
  const media = path.join(root, 'assets', 'media');
  if (fs.realpathSync(media) !== media || fs.lstatSync(media).isSymbolicLink()) throw Error('Linked media directory');
  for (const entry of fs.readdirSync(media, {withFileTypes: true})) {
    if (!entry.isFile() || !/^[a-f0-9]{20}\.(webp|png|jpeg)$/.test(entry.name)) throw Error('Unexpected public media file');
    const name = 'assets/media/' + entry.name; add(name);
    if (sha(files.get(name)).slice(0, 20) !== entry.name.split('.')[0]) throw Error('Incorrect media content hash: ' + name);
  }
  const document = htmlParser.parse(files.get('index.html').toString('utf8'));
  function visit(node) {
    const attrs = Object.fromEntries((node.attrs || []).map(a => [a.name, a.value]));
    if (node.tagName === 'script' && attrs.src) add(reference('index.html', attrs.src), ['.js', '.mjs']);
    if (node.tagName === 'link' && /(?:^|\s)(stylesheet|preload|modulepreload)(?:\s|$)/i.test(attrs.rel || '') && attrs.href) add(reference('index.html', attrs.href));
    for (const child of node.childNodes || []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(document);
  // The public asset tables store runtime images as standalone string values.
  // Read those values without executing game code, so deleting a referenced image cannot pass packaging.
  for (const [name, bytes] of [...files]) {
    if (!/\.(?:js|mjs)$/.test(name)) continue;
    const ast = jsParser.parse(bytes.toString('utf8'), {ecmaVersion: 'latest', sourceType: name.endsWith('.mjs') ? 'module' : 'script'});
    const pending = [ast];
    function mediaValue(value) {
      if (typeof value !== 'string' || !value.includes('assets/media/')) return;
      if (!value.startsWith('assets/media/')) throw Error('Runtime media must use a standalone asset-table path: ' + name);
      add(reference('index.html', value), ['.webp', '.png', '.jpeg']);
    }
    while (pending.length) {
      const node = pending.pop();
      if (node.type === 'Literal') mediaValue(node.value);
      if (node.type === 'TemplateLiteral' && node.quasis.some(part => part.value.cooked?.includes('assets/media/'))) {
        if (node.expressions.length) throw Error('Dynamic media URL must be replaced by explicit asset-table paths: ' + name);
        mediaValue(node.quasis[0].value.cooked);
      }
      for (const value of Object.values(node)) {
        if (Array.isArray(value)) for (const child of value) {if (child && typeof child === 'object' && child.type) pending.push(child);}
        else if (value && typeof value === 'object' && value.type) pending.push(value);
      }
    }
  }
  const parsedCss = new Set();
  while ([...files.keys()].some(name => name.endsWith('.css') && !parsedCss.has(name))) {
    for (const [name, bytes] of [...files]) {
      if (!name.endsWith('.css') || parsedCss.has(name)) continue;
      parsedCss.add(name);
      const ast = cssParser.parse(bytes.toString('utf8'));
      cssParser.walk(ast, node => {
        if (node.type === 'Url') add(reference(name, node.value));
        if (node.type === 'Atrule' && node.name.toLowerCase() === 'import' && node.prelude?.children?.first?.type === 'String') add(reference(name, node.prelude.children.first.value), ['.css']);
        if (node.type === 'Raw' && /url\s*\(/i.test(node.value)) throw Error('Unparsed CSS resource reference: ' + name);
      });
    }
  }
  for (const name of ['content.js', 'rules.js', 'app.js', 'matching.js']) if (!files.has(name)) throw Error('Missing game entrypoint: ' + name);
  const info = JSON.parse(files.get('build-info.json').toString('utf8'));
  if (info.chapters !== 10 || info.questions !== 30 || info.maxXP !== 1000) throw Error('Unexpected game build metadata');
  if (files.size > 19999) throw Error('Too many public assets');
  return {root, settings, git, info, rules: headerRules(files.get('_headers').toString('utf8')),
    files: new Map([...files].sort(([a], [b]) => a.localeCompare(b)))};
}

function manifest(snapshot) {
  return {schemaVersion: 1, generator: GENERATOR, repository: snapshot.settings.repository,
    branch: snapshot.settings.branch, commit: snapshot.git.commit, dirty: snapshot.git.dirty,
    release: snapshot.info.release, headersHash: sha(snapshot.files.get('_headers')),
    files: Object.fromEntries([...snapshot.files].filter(([name]) => name !== '_headers').map(([name, data]) => [name, sha(data)]))};
}

function ownedDirectory(root, directory, repository) {
  if (!directory.startsWith(root + path.sep) || fs.lstatSync(directory).isSymbolicLink() ||
      fs.realpathSync(directory) !== directory || !fs.statSync(directory).isDirectory()) throw Error('Refusing a linked or external output directory');
  const data = fs.readFileSync(path.join(directory, MANIFEST));
  if (data.length > 2 * 1024 * 1024) throw Error('Invalid output ownership manifest');
  const owner = JSON.parse(data.toString('utf8'));
  if (owner.schemaVersion !== 1 || owner.generator !== GENERATOR || owner.repository !== repository ||
      !owner.files || typeof owner.files !== 'object' || Array.isArray(owner.files) || !/^[a-f0-9]{64}$/.test(owner.headersHash)) throw Error('Unowned output directory');
  const expected = new Map(Object.entries(owner.files)); expected.set('_headers', owner.headersHash);
  for (const [name, hash] of expected) if (safeName(name) === MANIFEST || !/^[a-f0-9]{64}$/.test(hash)) throw Error('Invalid output ownership record');
  const allowedDirectories = new Set();
  for (const name of expected.keys()) { let parent = path.posix.dirname(name); while (parent !== '.') { allowedDirectories.add(parent); parent = path.posix.dirname(parent); } }
  const actual = [];
  function walk(folder, prefix = '') {
    for (const entry of fs.readdirSync(folder, {withFileTypes: true})) {
      const name = prefix + entry.name, target = path.join(folder, entry.name);
      if (entry.isSymbolicLink() || fs.realpathSync(target) !== target) throw Error('Linked output entry');
      if (entry.isDirectory() && allowedDirectories.has(name)) walk(target, name + '/');
      else if (entry.isFile()) actual.push(name);
      else throw Error('Unowned output entry: ' + name);
    }
  }
  walk(directory);
  if (actual.length !== expected.size + 1 || !actual.includes(MANIFEST) || actual.some(name => name !== MANIFEST && !expected.has(name))) throw Error('Output contains unowned files');
  for (const [name, hash] of expected) if (sha(fs.readFileSync(path.join(directory, name))) !== hash) throw Error('Generated output was modified: ' + name);
  return owner;
}

module.exports = {ROOT, GENERATOR, MANIFEST, sha, config, gitState, headerRules, expectedHeaders, collect, manifest, ownedDirectory};
