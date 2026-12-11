const assert = require('node:assert/strict');
const lib = require('./deployment-lib.cjs');

function urls(args, settings = lib.config()) {
  if (args.length !== 2 || !settings.cloudflareUrl) throw Error('Register the actual Cloudflare production URL before verifying both sites');
  const parsed = args.map(value => new URL(value));
  if (parsed.some(url => url.protocol !== 'https:' || url.username || url.password || url.search || url.hash)) throw Error('Deployment URLs require HTTPS without credentials, query or fragment');
  for (const url of parsed) if (!url.pathname.endsWith('/')) url.pathname += '/';
  if (parsed[0].href !== settings.githubUrl || parsed[1].href !== settings.cloudflareUrl || parsed[0].origin === parsed[1].origin) throw Error('Use the two registered production origins');
  return parsed;
}

async function verify(args, request = fetch, snapshot = lib.collect()) {
  const sites = urls(args, snapshot.settings);
  if (snapshot.git.dirty) throw Error('Verify a clean, committed working tree');
  async function response(url) {
    const res = await request(url, {cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000), headers: {'User-Agent': 'yiwen-deployment-check', 'Accept': '*/*'}});
    if (!res.ok) throw Error('Deployment request failed: ' + url + ' (' + res.status + ')');
    return res;
  }
  async function json(url) {
    const bytes = Buffer.from(await (await response(url)).arrayBuffer());
    if (bytes.length > 2 * 1024 * 1024) throw Error('Deployment metadata is too large');
    return JSON.parse(bytes.toString('utf8'));
  }
  const api = 'https://api.github.com/repos/' + snapshot.settings.repository;
  if ((await json(api + '/commits/' + snapshot.settings.branch)).sha !== snapshot.git.commit) throw Error('GitHub branch does not match the local commit');
  const deployments = await json(api + '/deployments?environment=github-pages&per_page=10');
  const candidates = deployments.filter(item => item.sha === snapshot.git.commit && item.environment === 'github-pages' && Number.isSafeInteger(item.id));
  let active = false;
  for (const item of candidates) {
    const statuses = await json(api + '/deployments/' + item.id + '/statuses');
    if (statuses[0]?.state === 'success' && statuses[0]?.environment_url === sites[0].href) active = true;
  }
  if (!active) throw Error('GitHub Pages has not successfully deployed this commit');
  const expected = lib.manifest(snapshot);
  try { assert.deepEqual(await json(new URL(lib.MANIFEST, sites[1]).href), expected); }
  catch (error) { throw Error('Cloudflare deployment manifest differs from the committed build', {cause: error}); }
  const entries = [...snapshot.files].filter(([name]) => name !== '_headers');
  const results = [];
  for (const [index, site] of sites.entries()) {
    for (let offset = 0; offset < entries.length; offset += 6) {
      await Promise.all(entries.slice(offset, offset + 6).map(async ([name, data]) => {
        const url = name === 'index.html' ? site : new URL(name, site);
        const res = await response(url.href);
        if (lib.sha(Buffer.from(await res.arrayBuffer())) !== lib.sha(data)) throw Error('Stale or different asset: ' + site.hostname + '/' + name);
        if (index === 1) for (const [key, value] of Object.entries(lib.expectedHeaders(snapshot.rules, url.pathname))) {
          if (res.headers.get(key) !== value) throw Error('Missing or different Cloudflare header: ' + name + ' / ' + key);
        }
      }));
    }
    results.push({url: site.href, filesMatched: entries.length});
  }
  return {synchronized: true, commit: snapshot.git.commit, release: snapshot.info.release, sites: results};
}

if (require.main === module) verify(process.argv.slice(2)).then(value => console.log(JSON.stringify(value, null, 2))).catch(error => {console.error(error.message); process.exitCode = 1;});
module.exports = {urls, verify};
