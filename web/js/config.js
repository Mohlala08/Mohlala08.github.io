// Central place for site-wide settings.
export const CONFIG = {
  siteName: 'Elevate University Preparations',
  gaMeasurementId: 'G-9ZQD12NGG1',
  nsfasUrl: 'https://my.nsfas.org.za/',
  // Shown in the footer. Update when the programme data is re-checked.
  dataUpdated: 'November 2026',
  // Set in Phase 2 once the backend is deployed (see docs/ARCHITECTURE.md)
  apiBaseUrl: null,
  // Replaced with the commit id on deploy (scripts/build-site.mjs). 'dev' = local, no cache-busting.
  build: 'dev'
};
