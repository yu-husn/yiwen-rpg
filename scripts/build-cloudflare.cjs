// Build locally for validation; production deployment is triggered by the reviewed Git commit.
const fs = require('node:fs');
const path = require('node:path');
const lib = require('./deployment-lib.cjs');

function build(root = lib.ROOT) {
  const snapshot = lib.collect(root); root = snapshot.root;
  const out = path.join(root, 'cloudflare-dist'), lockPath = path.join(root, '.cloudflare-build.lock');
  const lock = fs.openSync(lockPath, 'wx');
  try {
    if (fs.existsSync(out)) lib.ownedDirectory(root, out, snapshot.settings.repository);
    const stage = fs.mkdtempSync(path.join(root, '.cloudflare-stage-'));
    for (const [name, data] of snapshot.files) {
      const target = path.join(stage, name); fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, data);
    }
    fs.writeFileSync(path.join(stage, lib.MANIFEST), JSON.stringify(lib.manifest(snapshot), null, 2) + '\n');
    lib.ownedDirectory(root, stage, snapshot.settings.repository);
    let backup;
    if (fs.existsSync(out)) {
      lib.ownedDirectory(root, out, snapshot.settings.repository);
      backup = fs.mkdtempSync(path.join(root, '.cloudflare-backup-'));
      fs.rmdirSync(backup); fs.renameSync(out, backup);
    }
    try { fs.renameSync(stage, out); }
    catch (error) { if (backup) fs.renameSync(backup, out); throw error; }
    if (backup) {
      lib.ownedDirectory(root, backup, snapshot.settings.repository);
      fs.rmSync(backup, {recursive: true, force: false});
    }
    return {release: snapshot.info.release, commit: snapshot.git.commit, dirty: snapshot.git.dirty,
      files: snapshot.files.size + 1, bytes: [...snapshot.files.values()].reduce((sum, data) => sum + data.length, 0), output: 'cloudflare-dist'};
  } finally { fs.closeSync(lock); fs.unlinkSync(lockPath); }
}

if (require.main === module) {
  try { console.log(JSON.stringify(build(), null, 2)); } catch (error) { console.error(error.message); process.exitCode = 1; }
}
module.exports = {collect: lib.collect, build};
