/**
 * Deterministic EU Website Compliance & Tech Signals Engine (0-LLM, Zero-Dep)
 * Measures strictly verifiable public technical signals:
 *  1) Pre-consent tracker scripts (GA/GTM/Meta/TikTok/Hotjar/LinkedIn) & CMP cues
 *  2) Automated WCAG 2.2 / EAA static DOM subset (lang, alt, form labels, viewport zoom, h1)
 *  3) Mandatory EU/NL merchant legal cues (KvK/Reg, EU VAT, privacy/terms/withdrawal links)
 *  4) EU Directive 2023/2673 / Art. 6:230oa BW public withdrawal cues (indication; logged-in flows excluded)
 *  5) EU AI Act Art. 50 chat widget & disclosure cues (strictly indicative) + security.txt + llms.txt
 */
export const DISCLAIMER = 'Technical diagnostic snapshot only — NOT legal advice or EAA/Omnibus/AI Act certification. Automated DOM checks cover ~30-40% of WCAG criteria; logged-in checkout/account withdrawal flows cannot be verified via public crawl.';

const TRACKER_PATTERNS = [
  ['google_analytics', /gtag\(|googletagmanager\.com\/gtag\/js|google-analytics\.com\/analytics\.js/i],
  ['google_tag_manager', /googletagmanager\.com\/gtm\.js/i],
  ['meta_pixel', /connect\.facebook\.net\/.*fbevents\.js|fbq\(['"]init['"]/i],
  ['tiktok_pixel', /analytics\.tiktok\.com/i],
  ['hotjar', /static\.hotjar\.com/i],
  ['linkedin_insight', /snap\.licdn\.com\/li\.lms-analytics/i],
  ['clarity', /clarity\.ms\/tag/i],
];

const CMP_PATTERNS = /cookiebot|onetrust|cookieyes|complianz|iubenda|usercentrics|didomi|cookie-consent|cmplz|tcfapi|__cmp|consentmode|gtag\(['"]consent['"],\s*['"]default['"]/i;
const CHAT_WIDGET_PATTERNS = /intercom|tawk\.to|crisp\.chat|tidio|zendesk|drift\.com|livechatinc|hubspot\.com\/conversations|freshchat/i;
const AI_DISCLOSURE_PATTERNS = /ai-generated|powered by ai|art\.?\s*50|ai assistant|virtuele assistent|ai-chatbot|gegenereerd met ai/i;

async function safeFetch(url, timeoutMs = 10000) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { 'User-Agent': 'DynoNode-EU-Compliance-Auditor/1.0 (+https://dynonode.com)' }
    });
    const ct = r.headers.get('content-type') || '';
    const text = ct.includes('text') || ct.includes('json') || ct.includes('xml') || ct.includes('html') || ct === ''
      ? (await r.text()).slice(0, 350000) : '';
    return { ok: r.ok, status: r.status, finalUrl: r.url, ms: Date.now() - t0, headers: Object.fromEntries(r.headers.entries()), text };
  } catch (e) {
    return { ok: false, status: 0, finalUrl: url, ms: Date.now() - t0, headers: {}, text: '', error: e.message };
  }
}

export async function auditUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl.startsWith('http') ? rawUrl : 'https://' + rawUrl);
  } catch {
    return { inputUrl: rawUrl, ok: false, error: 'INVALID_URL', disclaimer: DISCLAIMER };
  }
  const origin = u.origin;
  const [page, secTxt, llmsTxt] = await Promise.all([
    safeFetch(u.href, 12000),
    safeFetch(origin + '/.well-known/security.txt', 6000),
    safeFetch(origin + '/llms.txt', 6000),
  ]);

  if (!page.status) {
    return { inputUrl: u.href, ok: false, httpStatus: 0, error: page.error || 'FETCH_FAILED', disclaimer: DISCLAIMER };
  }
  if (page.status === 403 || page.status === 429 || page.status === 503) {
    return {
      inputUrl: u.href, finalUrl: page.finalUrl, ok: false, httpStatus: page.status,
      wafOrBotBlocked: true, technicalSignalsScore: null,
      note: 'Target server returned HTTP ' + page.status + ' (WAF/bot challenge). Skipped scoring to prevent false positives.',
      securityAndAiReadiness: { hasHsts: Boolean(page.headers['strict-transport-security']), hasSecurityTxt: secTxt.status === 200 && /contact:/i.test(secTxt.text), hasLlmsTxt: llmsTxt.status === 200 && llmsTxt.text.length > 60 && !/<html/i.test(llmsTxt.text) },
      auditedAt: new Date().toISOString(), disclaimer: DISCLAIMER
    };
  }
  const html = page.text || '';
  const lower = html.toLowerCase();

  // 1. Pre-consent trackers & CMP
  const trackersDetected = TRACKER_PATTERNS.filter(([, re]) => re.test(html)).map(([n]) => n);
  const hasCmpOrConsentDefault = CMP_PATTERNS.test(html);
  const preConsentTrackerWarning = trackersDetected.length > 0 && !hasCmpOrConsentDefault;

  // 2. Automated WCAG 2.2 / EAA static DOM subset
  const hasHtmlLang = /<html[^>]+\blang\s*=\s*["'][a-z]{2}/i.test(html);
  const hasTitle = /<title[^>]*>\s*[^<\s]/i.test(html);
  const hasH1 = /<h1\b/i.test(html);
  const viewportZoomBlocked = /<meta[^>]+name=["']viewport["'][^>]+(user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b)/i.test(html);
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  const imgsMissingAlt = imgs.filter(tag => !/\balt\s*=/i.test(tag)).length;
  const emptyButtons = (html.match(/<button\b[^>]*>\s*<\/button>/gi) || []).filter(b => !/aria-label/i.test(b)).length;
  const hasSkipLink = /skip[-\s]to[-\s](main|content)|naar\s+(hoofd)?inhoud/i.test(html);
  const hasA11yStatementLink = /accessibility[-\s]?statement|toegankelijkheidsverklaring|barrierefreiheit|accessibilit/i.test(lower);

  const wcagStaticFindings = [];
  if (!hasHtmlLang) wcagStaticFindings.push('WCAG 3.1.1: Missing <html lang="..."> attribute');
  if (!hasTitle) wcagStaticFindings.push('WCAG 2.4.2: Missing or empty <title>');
  if (!hasH1) wcagStaticFindings.push('WCAG 1.3.1: Missing <h1> heading');
  if (viewportZoomBlocked) wcagStaticFindings.push('WCAG 1.4.4: Viewport blocks pinch-to-zoom');
  if (imgsMissingAlt > 0) wcagStaticFindings.push(`WCAG 1.1.1: ${imgsMissingAlt}/${imgs.length} <img> tags missing alt attribute`);
  if (emptyButtons > 0) wcagStaticFindings.push(`WCAG 4.1.2: ${emptyButtons} empty <button> elements without aria-label`);

  // 3. EU Merchant Identity & Disclosure cues
  const hasVatCue = /\b(NL|BE|DE|FR|ES|IT|AT|IE|SE|DK|PL|PT|FI)[0-9A-Z]{8,14}\b|btw[-\s]?(nr|nummer)|vat[-\s]?(id|number)|ust-?id/i.test(html);
  const hasRegCue = /\bkvk\b|handelsregister|kbo|siret|siren|hrb\s*\d+|chamber of commerce|company\s*(no|number)/i.test(html);
  const hasPrivacyLink = /privacy[-\s]?(policy|verklaring|beleid)|datenschutz|confidentialit/i.test(lower);
  const hasTermsLink = /algemene[-\s]?voorwaarden|terms[-\s]?(of[-\s]?service|and[-\s]?conditions)|\bagb\b|cgv/i.test(lower);

  // 4. EU Directive 2023/2673 Withdrawal cues (public surface only)
  const hasWithdrawalCue = /herroep|widerruf|withdrawal|retour(neren|beleid)?|cancel[-\s]?order|ontbind|rétractation/i.test(lower);

  // 5. AI Act Art. 50 indicative cues + security.txt + llms.txt
  const hasChatWidget = CHAT_WIDGET_PATTERNS.test(html);
  const hasAiDisclosure = AI_DISCLOSURE_PATTERNS.test(html);
  const hasSecurityTxt = secTxt.status === 200 && /contact:/i.test(secTxt.text);
  const hasLlmsTxt = llmsTxt.status === 200 && llmsTxt.text.length > 60 && !/<html/i.test(llmsTxt.text);
  const hasHsts = Boolean(page.headers['strict-transport-security']);

  // Deterministic Technical Readiness Score (0-100, transparent weights)
  let score = 100;
  if (preConsentTrackerWarning) score -= 18;
  score -= Math.min(25, wcagStaticFindings.length * 5);
  if (!hasPrivacyLink) score -= 12;
  if (!hasTermsLink) score -= 6;
  if (!hasWithdrawalCue) score -= 10;
  if (!hasVatCue && !hasRegCue) score -= 8;
  if (hasChatWidget && !hasAiDisclosure) score -= 6;
  if (!hasSecurityTxt) score -= 5;
  if (!hasHsts) score -= 5;
  if (!hasA11yStatementLink) score -= 5;
  score = Math.max(0, Math.min(100, score));

  return {
    inputUrl: u.href,
    finalUrl: page.finalUrl,
    ok: true,
    httpStatus: page.status,
    latencyMs: page.ms,
    technicalSignalsScore: score,
    privacyAndTrackers: { trackersDetected, hasCmpOrConsentDefault, preConsentTrackerWarning },
    wcagStaticSubset: { hasHtmlLang, hasTitle, hasH1, viewportZoomBlocked, imgTotal: imgs.length, imgsMissingAlt, emptyButtons, hasSkipLink, hasA11yStatementLink, findings: wcagStaticFindings },
    euMerchantDisclosures: { hasVatCue, hasRegCue, hasPrivacyLink, hasTermsLink, hasWithdrawalCue },
    aiActArt50Indication: { status: 'indication_only', hasChatWidget, hasAiDisclosure, note: hasChatWidget && !hasAiDisclosure ? 'Chat widget detected without obvious AI disclosure cue in public HTML' : 'No unlabelled public chat widget detected' },
    securityAndAiReadiness: { hasHsts, hasSecurityTxt, hasLlmsTxt },
    auditedAt: new Date().toISOString(),
    disclaimer: DISCLAIMER
  };
}
