// Google Analytics only loads AFTER the visitor accepts (POPIA-friendly).
import { CONFIG } from './config.js';

const KEY = 'uniprep-analytics-consent';
let enabled = false;

function loadGA() {
  if (enabled || !CONFIG.gaMeasurementId) return;
  enabled = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', CONFIG.gaMeasurementId, { anonymize_ip: true });
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${CONFIG.gaMeasurementId}`;
  document.head.appendChild(s);
}

export function track(name, params = {}) {
  if (enabled && window.gtag) window.gtag('event', name, params);
}

function getConsent() { try { return localStorage.getItem(KEY); } catch { return null; } }
function setConsent(v) { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } }

export function initAnalytics() {
  const consent = getConsent();
  if (consent === 'yes') loadGA();
  if (consent === null) {
    const bar = document.createElement('div');
    bar.className = 'consent-banner';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Analytics consent');
    bar.innerHTML = '<span>We use anonymous analytics to improve this site. Allow?</span><button data-c="yes">Allow</button><button data-c="no">No thanks</button>';
    bar.addEventListener('click', e => {
      const c = e.target?.dataset?.c;
      if (!c) return;
      setConsent(c);
      if (c === 'yes') loadGA();
      bar.remove();
    });
    document.body.appendChild(bar);
  }
  // one delegated listener for every tracked link
  document.addEventListener('click', e => {
    const a = e.target.closest?.('a[data-track]');
    if (a) track(a.dataset.track, { event_category: 'engagement', event_label: a.href, university: a.dataset.uni });
  });
}
