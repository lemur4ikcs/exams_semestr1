/* Presentation only: keep native nodes, labels, accessibility controls and handlers. */
(function () {
  'use strict';
  var bar=document.querySelector('.top-header,.topbar,.app-header');
  if (!bar) return;
  var grid=bar.querySelector(':scope > .header-inner') || bar;
  var ident=grid.querySelector(':scope > .header-left,:scope > .topbar-left,:scope > .brand');
  var nav=grid.querySelector(':scope > nav');
  var tools=grid.querySelector(':scope > .header-actions,:scope > #themeBtn');
  if (!ident || !nav || !tools) return;
  bar.classList.add('atlas-course-bar');
  grid.classList.add('atlas-head-grid');
  ident.classList.add('atlas-course-identity');
  nav.classList.add('atlas-mode-nav');
  tools.classList.add('atlas-course-tools');
  document.documentElement.dataset.atlasLayout='folio';
})();
