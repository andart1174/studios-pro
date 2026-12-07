#!/usr/bin/env node
/**
 * Studios-Pro Dual-Engine Search Notifier
 * ========================================
 * Notifies search engines right after deployment:
 *  1. IndexNow (api.indexnow.org) -> Bing, ChatGPT Search, DuckDuckGo, Yandex, Seznam, Naver, Yep
 *  2. Google WebSub Hub (pubsubhubbub.appspot.com) -> instant feed.xml discovery
 *  3. Optional Bing Webmaster URL Submission API (if BING_WEBMASTER_API_KEY is set)
 *
 * Flags:
 *   --changed   Submit changed HTML/route URLs detected between HEAD~1..HEAD (plus core hubs)
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

const SITE_HOST = 'studios-pro.com';
const SITE_ORIGIN = `https://${SITE_HOST}`;
const KEY = process.env.INDEXNOW_KEY || '7d4e9b2a8f1c6035a4e7b8d2c9f1063e';
const KEY_FILE = path.join(__dirname, 'public', `${KEY}.txt`);
const SITEMAP_PATH = path.join(__dirname, 'public', 'sitemap.xml');

if (!fs.existsSync(KEY_FILE)) {
  fs.writeFileSync(KEY_FILE, KEY.trim(), 'utf8');
  console.log(`Generated IndexNow key file: public/${KEY}.txt`);
}

if (!fs.existsSync(SITEMAP_PATH)) {
  console.error('Sitemap file not found, skipping search ping.');
  process.exit(0);
}

const sitemapContent = fs.readFileSync(SITEMAP_PATH, 'utf8');
const locRegex = /<loc>(https:\/\/studios-pro\.com\/[^<]*)<\/loc>/g;
const allUrlsSet = new Set();
let match;
while ((match = locRegex.exec(sitemapContent)) !== null) {
  allUrlsSet.add(match[1].trim());
}

function getChangedUrls() {
  try {
    const out = execSync('git diff --name-only HEAD~1 HEAD', { cwd: __dirname, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString('utf8')
      .split(/\r?\n/)
      .map(s => s.trim())
      .filter(Boolean);
    const urls = new Set([
      `${SITE_ORIGIN}/`,
      `${SITE_ORIGIN}/fr/`,
      `${SITE_ORIGIN}/changelog`,
      `${SITE_ORIGIN}/fr/changelog`
    ]);
    for (const rel of out) {
      if (rel === 'index.html' || rel.startsWith('src/')) urls.add(`${SITE_ORIGIN}/`);
      else if (rel.startsWith('public/apps/')) {
        const parts = rel.split('/');
        if (parts[2]) urls.add(`${SITE_ORIGIN}/apps/${parts[2]}/`);
      } else if (/^public\/(tools|compare|blog|viewer|convert|cards|ar-viewer)\/(.+)\.html$/.test(rel)) {
        const clean = rel.replace(/^public\//, '').replace(/\/index\.html$/, '/').replace(/\.html$/, '');
        urls.add(`${SITE_ORIGIN}/${clean}`);
      } else if (/^public\/fr\/(tools|compare|blog)\/(.+)\.html$/.test(rel)) {
        const clean = rel.replace(/^public\//, '').replace(/\/index\.html$/, '/').replace(/\.html$/, '');
        urls.add(`${SITE_ORIGIN}/${clean}`);
      } else if (rel === 'public/changelog.html') urls.add(`${SITE_ORIGIN}/changelog`);
      else if (rel === 'public/fr/changelog.html') urls.add(`${SITE_ORIGIN}/fr/changelog`);
      else if (rel === 'public/embed.html') urls.add(`${SITE_ORIGIN}/embed`);
      else if (rel === 'public/extensions.html') urls.add(`${SITE_ORIGIN}/extensions`);
      else if (rel === 'public/showcase/index.html') urls.add(`${SITE_ORIGIN}/showcase/`);
      else if (rel === 'public/fr/showcase/index.html') urls.add(`${SITE_ORIGIN}/fr/showcase/`);
    }
    return Array.from(urls).filter(u => allUrlsSet.has(u));
  } catch (_) {
    return [];
  }
}

function requestAsync(options, bodyStr) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => resolve({ statusCode: res.statusCode, body: data.trim() }));
    });
    req.on('error', reject);
    if (bodyStr) req.write(bodyStr);
    req.end();
  });
}

(async () => {
  const onlyChanged = process.argv.includes('--changed');
  let urlList = onlyChanged ? getChangedUrls() : Array.from(allUrlsSet);
  if (urlList.length === 0) urlList = Array.from(allUrlsSet);
  urlList = urlList.slice(0, 10000);

  console.log(`Prepared ${urlList.length} canonical URLs (${onlyChanged ? 'changed-only mode' : 'full sitemap mode'}) for search notification.`);

  // 1. IndexNow Hub
  try {
    const payload = JSON.stringify({
      host: SITE_HOST,
      key: KEY,
      keyLocation: `${SITE_ORIGIN}/${KEY}.txt`,
      urlList
    });
    const res = await requestAsync({
      hostname: 'api.indexnow.org',
      port: 443,
      path: '/indexnow',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, payload);
    if (res.statusCode === 200 || res.statusCode === 202) {
      console.log(`SUCCESS: IndexNow (api.indexnow.org) accepted ${urlList.length} URLs (HTTP ${res.statusCode}).`);
    } else {
      console.log(`WARN: IndexNow returned HTTP ${res.statusCode}${res.body ? `: ${res.body.slice(0, 200)}` : ''}`);
    }
  } catch (e) {
    console.warn(`WARN: IndexNow ping error: ${e.message}`);
  }

  // 2. Google WebSub Hub (feed.xml real-time discovery)
  try {
    const form = `hub.mode=publish&hub.url=${encodeURIComponent(`${SITE_ORIGIN}/feed.xml`)}`;
    const res = await requestAsync({
      hostname: 'pubsubhubbub.appspot.com',
      port: 443,
      path: '/',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(form)
      }
    }, form);
    if (res.statusCode === 204 || res.statusCode === 200 || res.statusCode === 202) {
      console.log(`SUCCESS: Google WebSub Hub notified for feed.xml (HTTP ${res.statusCode}).`);
    } else {
      console.log(`INFO: Google WebSub Hub returned HTTP ${res.statusCode}${res.body ? `: ${res.body.slice(0, 200)}` : ''}`);
    }
  } catch (e) {
    console.warn(`WARN: WebSub ping error: ${e.message}`);
  }

  // 3. Optional Bing Webmaster URL Submission API
  const bingApiKey = (process.env.BING_WEBMASTER_API_KEY || '').trim();
  if (bingApiKey) {
    try {
      const batch = urlList.slice(0, 500);
      const bingBody = JSON.stringify({ siteUrl: SITE_ORIGIN, urlList: batch });
      const res = await requestAsync({
        hostname: 'ssl.bing.com',
        port: 443,
        path: `/webmaster/api.svc/json/SubmitUrlbatch?apikey=${encodeURIComponent(bingApiKey)}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Length': Buffer.byteLength(bingBody)
        }
      }, bingBody);
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log(`SUCCESS: Bing Webmaster API accepted ${batch.length} URLs (HTTP ${res.statusCode}).`);
      } else {
        console.log(`WARN: Bing Webmaster API returned HTTP ${res.statusCode}: ${res.body.slice(0, 200)}`);
      }
    } catch (e) {
      console.warn(`WARN: Bing API ping error: ${e.message}`);
    }
  } else {
    console.log('INFO: BING_WEBMASTER_API_KEY not set — skipped direct Bing batch API (IndexNow already covers Bing).');
  }
})();
