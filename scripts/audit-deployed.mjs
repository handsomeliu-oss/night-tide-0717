import { lookup } from 'node:dns/promises';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tls from 'node:tls';

const origin = 'https://handsomeliu-oss.github.io';
const basePath = '/night-tide-0717/';
const url = `${origin}${basePath}`;
const httpUrl = `http://handsomeliu-oss.github.io${basePath}`;
const host = 'handsomeliu-oss.github.io';
const resources = [
  '',
  'styles.css',
  'art.js',
  'audio.js',
  'app.js',
  'favicon.svg',
  'assets/share-cover.png',
  'assets/audio/night-train.m4a',
  'assets/audio/moonlit-sea.m4a',
  'assets/audio/night-train.wav',
  'assets/audio/moonlit-sea.wav'
];

function certificateInfo() {
  return new Promise((resolvePromise, reject) => {
    const socket = tls.connect({ host, port: 443, servername: host, rejectUnauthorized: true }, () => {
      const certificate = socket.getPeerCertificate(true);
      resolvePromise({
        authorized: socket.authorized,
        authorizationError: socket.authorizationError || null,
        protocol: socket.getProtocol(),
        subject: certificate.subject?.CN || null,
        issuer: certificate.issuer?.O || certificate.issuer?.CN || null,
        issuerCommonName: certificate.issuer?.CN || null,
        validFrom: certificate.valid_from ? new Date(certificate.valid_from).toISOString() : null,
        validTo: certificate.valid_to ? new Date(certificate.valid_to).toISOString() : null,
        fingerprint256: certificate.fingerprint256 || null
      });
      socket.end();
    });
    socket.setTimeout(12000, () => socket.destroy(new Error('TLS 连接超时')));
    socket.on('error', reject);
  });
}

async function fetchResource(name) {
  const response = await fetch(`${url}${name}`, { method: 'HEAD', redirect: 'follow' });
  return {
    path: `/${basePath}${name}`.replace(/\/+/g, '/'),
    status: response.status,
    contentType: response.headers.get('content-type'),
    contentLength: Number(response.headers.get('content-length') || 0),
    cacheControl: response.headers.get('cache-control')
  };
}

async function main() {
  const systemLookup = {
    ipv4: await lookup(host, { all: true, family: 4 }).then((items) => items.map((item) => item.address)),
    ipv6: await lookup(host, { all: true, family: 6 }).then((items) => items.map((item) => item.address)).catch(() => [])
  };
  let publicDns = null;
  try {
    const response = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(host)}&type=A`);
    if (response.ok) {
      const payload = await response.json();
      publicDns = {
        status: payload.Status,
        ipv4: (payload.Answer || []).filter((answer) => answer.type === 1).map((answer) => answer.data),
        ttl: (payload.Answer || []).map((answer) => answer.TTL)
      };
    }
  } catch (error) {
    publicDns = { error: error.message };
  }
  const certificate = await certificateInfo();
  const httpResponse = await fetch(httpUrl, { method: 'GET', redirect: 'manual' });
  const pageResponse = await fetch(url, { method: 'GET', redirect: 'follow' });
  const html = await pageResponse.text();
  const resourceResults = await Promise.all(resources.map(fetchResource));
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] || null;
  const ogUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1] || null;
  const ogImage = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1] || null;
  const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)"/)?.[1] || null;
  const audioTags = [...html.matchAll(/<audio\b[^>]*>/g)].map((match) => match[0]);

  const checks = {
    dnsResolved: systemLookup.ipv4.length + systemLookup.ipv6.length > 0 || (publicDns?.ipv4?.length || 0) > 0,
    tlsAuthorized: certificate.authorized === true,
    httpsStatusOk: pageResponse.status === 200,
    httpRedirectsToHttps: httpResponse.status === 301 && (httpResponse.headers.get('location') || '').startsWith('https://'),
    hstsEnabled: Boolean(pageResponse.headers.get('strict-transport-security')),
    allResourcesOk: resourceResults.every((item) => item.status === 200 && item.contentType && item.contentLength > 0),
    metadataMatches: canonical === url && ogUrl === url && ogImage === `${url}assets/share-cover.png`,
    cspPresent: Boolean(csp) && csp.includes("default-src 'self'") && csp.includes("connect-src 'none'"),
    audioDeferred: audioTags.length === 2 && audioTags.every((tag) => /preload="none"/.test(tag))
  };

  const report = {
    checkedAt: new Date().toISOString(),
    url,
    dns: { systemLookup, publicDns },
    certificate,
    httpRedirect: {
      status: httpResponse.status,
      location: httpResponse.headers.get('location')
    },
    page: {
      status: pageResponse.status,
      contentType: pageResponse.headers.get('content-type'),
      server: pageResponse.headers.get('server'),
      strictTransportSecurity: pageResponse.headers.get('strict-transport-security'),
      cacheControl: pageResponse.headers.get('cache-control'),
      lastModified: pageResponse.headers.get('last-modified')
    },
    metadata: { canonical, ogUrl, ogImage, cspPresent: Boolean(csp) },
    resources: resourceResults,
    checks,
    passed: Object.values(checks).every(Boolean)
  };

  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  mkdirSync(resolve(root, 'docs'), { recursive: true });
  writeFileSync(resolve(root, 'docs/deployed-audit.json'), `${JSON.stringify(report, null, 2)}\n`);

  console.log(`公网审计：${url}`);
  console.log(`公共 DNS：${publicDns?.ipv4?.join(', ') || '未取得'}；本机解析：${[...systemLookup.ipv4, ...systemLookup.ipv6].join(', ')}`);
  console.log(`TLS：${certificate.authorized ? '有效' : '无效'}，${certificate.issuer}，${certificate.validFrom} 至 ${certificate.validTo}`);
  console.log(`HTTP：${httpResponse.status} → ${httpResponse.headers.get('location')}`);
  console.log(`静态资源：${resourceResults.filter((item) => item.status === 200).length}/${resourceResults.length} 返回 200`);
  console.log(`结果：${report.passed ? '全部通过' : '存在失败项'}；明细已写入 docs/deployed-audit.json`);

  if (!report.passed) {
    console.error(JSON.stringify(checks, null, 2));
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
