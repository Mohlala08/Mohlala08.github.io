import { CONFIG } from './config.js';
import { initAnalytics } from './analytics.js';
import { getApplications } from './store.js';

const NAV = [
  ['index.html', 'Course Finder'],
  ['universities.html', 'Universities'],
  ['tvet.html', 'TVET Colleges'],
  ['no-fee.html', 'No Application Fee'],
  ['applications.html', 'My Applications']
];

/**
 * Renders the shared header, page heading and footer.
 * `intro` is plain text; `eyebrow` is a short label above the title; `facts` is a list of HTML snippets shown under the intro.
 */
export function renderLayout({ page, title, intro = '', eyebrow = '', facts = [] }) {
  document.body.insertAdjacentHTML('afterbegin', '<a class="skip" href="#main">Skip to content</a>');
  const header = document.getElementById('site-header');
  if (header) {
    const count = getApplications().length;
    const links = NAV.map(([href, label]) => `<a href="${href}"${page === href ? ' aria-current="page"' : ''}>${label}${
      href === 'applications.html' ? `<span class="nav-count" id="navCount"${count ? '' : ' hidden'}>${count}</span>` : ''}</a>`).join('') +
      `<a href="${CONFIG.nsfasUrl}" target="_blank" rel="noopener noreferrer" data-track="nsfas_click">NSFAS ↗</a>`;
    header.className = 'site-header';
    header.innerHTML = `
      <div class="wrap">
        <a class="brand" href="index.html" aria-label="Elevate University Preparations home"><span class="brand-word">Elevate</span><span class="brand-tag">University Preparations</span></a>
        <button class="menu-btn" id="menuBtn" aria-expanded="false" aria-controls="siteNav">Menu</button>
        <nav class="site-nav" id="siteNav" aria-label="Main">${links}</nav>
      </div>`;
    const btn = document.getElementById('menuBtn');
    const nav = document.getElementById('siteNav');
    btn.addEventListener('click', () => {
      const open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Close' : 'Menu';
    });
    window.addEventListener('uniprep:apps', e => {
      const el = document.getElementById('navCount');
      if (el) { el.textContent = e.detail; el.hidden = !e.detail; }
    });
  }
  const head = document.getElementById('page-head');
  if (head) {
    head.className = 'page-head';
    head.innerHTML = `<div class="wrap">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}<h1>${title}</h1>${intro ? `<p class="lead">${intro}</p>` : ''}${
      facts.length ? `<ul class="facts">${facts.map(f => `<li>${f}</li>`).join('')}</ul>` : ''}</div>`;
  }
  const footer = document.getElementById('site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `<div class="wrap">
      <div class="footer-grid">
        <div>
          <p><span class="brand-word">Elevate</span></p>
          <p>A free guide for South African learners applying to university or college. Course requirements come from each institution’s own prospectus${CONFIG.dataUpdated ? ` and were last checked in ${CONFIG.dataUpdated}` : ''}.</p>
          <p><strong>Always confirm with the institution before you apply.</strong> Requirements, fees and closing dates can change.</p>
        </div>
        <ul class="footer-links">
          ${NAV.map(([href, label]) => `<li><a href="${href}">${label}</a></li>`).join('')}
          <li><a href="${CONFIG.nsfasUrl}" target="_blank" rel="noopener noreferrer">NSFAS</a></li>
        </ul>
      </div>
      <p class="footer-base">&copy; ${new Date().getFullYear()} Elevate University Preparations. Free for every learner.</p></div>`;
  }
  initAnalytics();
  // If data cannot load (no signal, server hiccup), say so instead of leaving a blank page.
  // A failed top-level `await loadJSON(...)` in a page module surfaces as an 'error' event; other async failures as 'unhandledrejection'.
  const isLoadFailure = err => /HTTP \d|fetch|JSON|NetworkError|Load failed/i.test(String(err?.message || err || ''));
  window.addEventListener('error', e => { if (isLoadFailure(e.error || e.message)) showLoadError(); });
  window.addEventListener('unhandledrejection', e => { if (isLoadFailure(e.reason)) showLoadError(); });
}

function showLoadError() {
  if (document.getElementById('loadError')) return;
  const box = document.createElement('div');
  box.id = 'loadError';
  box.className = 'wrap';
  box.innerHTML = `<div class="alert alert-error" role="alert" style="margin-top:1rem">
    <strong>Something didn’t load.</strong> Check your internet connection and try again.
    <button type="button" class="btn btn-secondary btn-sm" style="margin-left:.5rem">Try again</button></div>`;
  box.querySelector('button').addEventListener('click', () => location.reload());
  (document.getElementById('main') || document.body).prepend(box);
}

export function toast(message) {
  document.querySelector('.toast')?.remove();
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = message;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}
