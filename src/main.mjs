import { Actor } from 'apify';
import { auditUrl } from './engine.mjs';

await Actor.init();
try {
  const input = (await Actor.getInput()) || {};
  const urls = Array.isArray(input.urls) ? input.urls.slice(0, 500) : (input.url ? [input.url] : ['https://www.dynonode.com']);
  const concurrency = Math.max(1, Math.min(Number(input.concurrency || 5), 10));
  for (let i = 0; i < urls.length; i += concurrency) {
    const batch = urls.slice(i, i + concurrency);
    const results = await Promise.all(batch.map((u) => auditUrl(String(u))));
    for (const res of results) {
      await Actor.pushData(res);
      try { await Actor.charge({ eventName: 'url-compliance-audited', count: 1 }); } catch {}
    }
  }
} finally {
  await Actor.exit();
}
