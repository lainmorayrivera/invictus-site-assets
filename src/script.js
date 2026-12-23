/* Tells the head code's safety net that the site script is running (see webflow-walkthrough.md, head code). */
window.__invictusReady = true;

/* Invictus prototype — minimal vanilla JS
   1. Mobile nav (full-screen panel, focus trap, Esc to close)
   2. Chapter 1 form (non-functional demo)
   3. Review toggle — PROTOTYPE ONLY, not part of the Webflow build */
(function () {
  'use strict';

  /* ---------- 1. Mobile nav ---------- */
  var menu = document.getElementById('nav-menu');
  var openBtn = document.querySelector('[data-nav-open]');
  var closeBtn = document.querySelector('[data-nav-close]');
  var mq = window.matchMedia('(max-width: 991px)');

  function focusables(root) {
    return Array.prototype.filter.call(
      root.querySelectorAll('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      function (el) { return el.offsetParent !== null; }
    );
  }
  function openMenu() {
    menu.classList.add('is-open');
    menu.setAttribute('role', 'dialog');
    menu.setAttribute('aria-modal', 'true');
    menu.setAttribute('aria-label', 'Site menu');
    openBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('is-locked');
    closeBtn.focus();
  }
  function closeMenu(returnFocus) {
    if (!menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open');
    menu.removeAttribute('role');
    menu.removeAttribute('aria-modal');
    openBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('is-locked');
    if (returnFocus !== false) openBtn.focus();
  }
  if (menu && openBtn && closeBtn) {
    openBtn.addEventListener('click', openMenu);
    closeBtn.addEventListener('click', function () { closeMenu(); });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) closeMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      if (e.key === 'Tab') {
        var f = focusables(menu);
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var onChange = function () { if (!mq.matches) closeMenu(false); };
    if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
  }

  /* Webflow renders <button> as <a href="#" role="button|tab">: keep the URL clean and let
     Space activate it like a real button (Enter already works on links). */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href="#"][role="button"], a[href="#"][role="tab"]');
    if (a) e.preventDefault();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== ' ' && e.key !== 'Spacebar') return;
    var a = e.target.closest && e.target.closest('a[role="button"], a[role="tab"]');
    if (!a) return;
    e.preventDefault();
    a.click();
  });

  /* ---------- 2. Chapter 1 form (demo only) ---------- */
  var form = document.querySelector('[data-chapter1-form]');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      var msg = form.querySelector('.form_message');
      msg.hidden = false;
      msg.focus();
    });
  }

})();

/* ---------- 4. Media headers ----------
   Webflow equivalents: a Background Video element (one for desktop, one for
   mobile, each hidden at the other breakpoints) and a small custom-code embed
   for the carousel. The navy header shows first and the media fades in once its
   first image has loaded. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var small = window.matchMedia('(max-width: 991px)').matches;   // tablets take the small clip too (29 Oct review, FB-4)
  var HOLD = 9000;   // each slide holds ~9 s, so there are no fast cuts

  Array.prototype.forEach.call(document.querySelectorAll('[data-media-header]'), function (hdr) {
    var video = hdr.querySelector('video');
    var slides = hdr.querySelectorAll('.header-media_slide');
    var dots = hdr.querySelectorAll('.header-media_dots [data-slide-to]');
    var btn = hdr.querySelector('[data-media-toggle]');
    var label = btn && btn.querySelector('.sr-only');
    var pauseText = label ? label.textContent : '';
    var i = 0, timer = null;

    // Fade the media in once the first visible image is ready (or immediately if it already is).
    var first = hdr.querySelector('.header-media_poster img, .header-media_slide.is-active img');
    function loaded() { requestAnimationFrame(function () { hdr.classList.add('is-loaded'); }); }
    // Webflow marks images lazy by default; a lazy image under a hidden (opacity 0) layer can
    // wait indefinitely, so load it now, and never let the header stay hidden for long.
    if (first && first.loading === 'lazy') first.loading = 'eager';
    if (!first || (first.complete && first.naturalWidth)) loaded();
    else { first.addEventListener('load', loaded); first.addEventListener('error', loaded); setTimeout(loaded, 2500); }

    // Seamless crossfade: the outgoing slide stays fully visible (and keeps its slow
    // drift) underneath while the incoming one fades in on top, so the picture never
    // dips to navy or snaps. The swap waits until the next image has loaded.
    var leaving = null, leaveTimer = null;
    function ready(img, cb) {
      if (!img || (img.complete && img.naturalWidth)) { cb(); return; }
      if (img.loading === 'lazy') img.loading = 'eager';
      img.addEventListener('load', cb, { once: true }); img.addEventListener('error', cb, { once: true });
    }
    function preload(n) {
      var img = slides[n % slides.length] && slides[n % slides.length].querySelector('img');
      if (img && img.loading === 'lazy') img.loading = 'eager';
    }
    function show(n) {
      n = (n + slides.length) % slides.length;
      if (n === i) return;
      var from = slides[i], to = slides[n];
      ready(to.querySelector('img'), function () {
        if (leaving) leaving.classList.remove('is-leaving');
        clearTimeout(leaveTimer);
        from.classList.remove('is-active'); from.classList.add('is-leaving'); leaving = from;
        to.classList.add('is-active');
        leaveTimer = setTimeout(function () { from.classList.remove('is-leaving'); leaving = null; }, 2600);
        Array.prototype.forEach.call(dots, function (d, k) {
          d.classList.toggle('is-active', k === n);
          if (k === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
        });
        i = n;
        preload(n + 1);
      });
    }
    // A dot jumps straight to its image and restarts the hold from there.
    Array.prototype.forEach.call(dots, function (d) {
      d.addEventListener('click', function () {
        show(+d.getAttribute('data-slide-to'));
        if (timer) { clearInterval(timer); timer = setInterval(function () { show(i + 1); }, HOLD); }
      });
    });
    function setState(paused) {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(paused));
      if (label) label.textContent = paused ? pauseText.replace('Pause', 'Play') : pauseText;
    }
    function play() {
      if (video) {
        // Load lazily, and only the source this screen needs (720x900 on phones).
        if (!video.getAttribute('src')) video.src = small ? video.dataset.srcMobile : video.dataset.srcDesktop;
        // Webflow strips the muted/loop attributes on publish; set them here so the clip loops and phones autoplay it.
        video.muted = true; video.loop = true;
        var p = video.play(); if (p && p.catch) p.catch(function () {});
      }
      if (slides.length > 1 && !timer) timer = setInterval(function () { show(i + 1); }, HOLD);
      setState(false);
    }
    function pause() {
      if (video) video.pause();
      clearInterval(timer); timer = null;
      setState(true);
    }
    if (video) video.addEventListener('playing', function () { hdr.classList.add('is-playing'); });
    if (btn) btn.addEventListener('click', function () { btn.getAttribute('aria-pressed') === 'true' ? play() : pause(); });
    if (slides.length > 1) preload(1);

    // Reduced motion and Save-Data: start paused on the still image.
    if (reduce || saveData) setState(true); else play();
  });

  var nav = document.querySelector('.navbar_component');   // every page's navbar is the dark one (Webflow bakes it in, no .is-dark)
  // Reading progress line on every page but Home (Webflow's navbar is one shared component, so it's set here).
  if (nav && !/\/(index\.html)?$/.test(location.pathname)) nav.setAttribute('data-progress', '');
  if (nav) {
    // Phones: the navbar slides away on scroll down and returns on scroll up (html.nav-hidden).
    var rootEl = document.documentElement, lastY = window.scrollY, navMq = window.matchMedia('(max-width: 991px)');
    var onScroll = function () {
      var y = window.scrollY;
      nav.classList.toggle('is-scrolled', y > 8);
      // The panel system's own jumps (deep links, tabs) must not hide the navbar (release audit RA-06).
      if (Date.now() - (window.__invictusProgrammaticScroll || 0) < 1500) rootEl.classList.remove('nav-hidden');
      else if (navMq.matches && !document.body.classList.contains('is-locked')) {
        if (y > lastY + 6 && y > 160) rootEl.classList.add('nav-hidden');
        else if (y < lastY - 6 || y < 160) rootEl.classList.remove('nav-hidden');
      } else rootEl.classList.remove('nav-hidden');
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    nav.addEventListener('focusin', function () { rootEl.classList.remove('nav-hidden'); });   // keyboard users always see it
    onScroll();
  }
})();

/* ---------- 5. Bucknell-style reveals ----------
   Sections fade up as they enter the viewport. Grid children stagger by 0.08 s,
   photos settle from a slight zoom, and stat numbers count up.
   Webflow: Interactions (GSAP) "Scroll into view" on the same elements. */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.classList.contains('js-motion')) return;          // reduced motion: everything is simply visible
  if (!('IntersectionObserver' in window)) { root.classList.remove('js-motion'); return; }

  var main = document.querySelector('main');
  var BLOCKS = '.section-header, h2, h3, h4, p, .button-group, li, blockquote, figure, .image-frame, form, table, [class$="_card"]';
  var targets = [];
  Array.prototype.forEach.call(main.querySelectorAll('section:not(.section_header-media)'), function (section) {
    Array.prototype.forEach.call(section.querySelectorAll(BLOCKS), function (el) {
      // Only the outermost block animates, so nothing double-animates. Prototype-only UI is skipped.
      if (el.parentElement.closest('[data-reveal]') || el.closest('.variant-flag, .prototype-note, [data-rotator], [data-insights-carousel]')) return;
      el.setAttribute('data-reveal', '');
      // Stagger siblings that share a parent (cards in a grid, list items).
      var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.hasAttribute('data-reveal'); });
      el.style.setProperty('--reveal-delay', Math.min(sibs.indexOf(el) * 0.08, 0.4) + 's');
      targets.push(el);
    });
    Array.prototype.forEach.call(section.querySelectorAll('img'), function (img) {
      if (img.closest('[data-rotator], [data-insights-carousel], [data-book-flip]')) return;   // these animate themselves (the 3D book relies on its own transforms)
      if (img.getAttribute('alt') === '') return;   // decorative images (watermarks) keep their own low opacity; Webflow drops aria-hidden on images, alt="" survives
      img.setAttribute('data-reveal-img', '');
      targets.push(img);
    });
  });

  // Carousels opt in as one block ([data-reveal-band]); their slides then animate themselves.
  Array.prototype.forEach.call(main.querySelectorAll('[data-reveal-band]'), function (el) { targets.push(el); });

  function countUp(el) {
    var m = el.textContent.match(/^(\D*)([\d.,]+)(.*)$/);
    if (!m) return;
    var end = parseFloat(m[2].replace(/,/g, '')), t0 = null, dur = 1400;
    function step(ts) {
      if (!t0) t0 = ts;
      var k = Math.min((ts - t0) / dur, 1), eased = 1 - Math.pow(1 - k, 3);
      el.textContent = m[1] + Math.round(end * eased).toLocaleString('en-US') + m[3];
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target;
      io.unobserve(el);
      var reveal = function () { el.classList.add('is-revealed'); };
      // Photos wait until they've loaded, so they fade in rather than pop in.
      if (el.tagName === 'IMG' && !(el.complete && el.naturalWidth)) { el.addEventListener('load', reveal); el.addEventListener('error', reveal); }
      else reveal();
      Array.prototype.forEach.call(el.querySelectorAll ? el.querySelectorAll('.stats_number') : [], countUp);
      if (el.classList && el.classList.contains('stats_number')) countUp(el);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  targets.forEach(function (el) {
    if (el.getBoundingClientRect().top < window.innerHeight * .9) el.style.setProperty('--reveal-delay', '0s');
    io.observe(el);
  });
})();

/* ---------- 5b. Epilogue (Don's notes, 22 and 26 Oct 2026; wording from the printed epilogue) ----------
   Book: a sixth section after Part V, in the same style as the Parts, and a sixth link in the strip at the top.
   Home: a sixth "Five parts" tab. Both are built here, before the rotator, the sub-nav highlighter and the
   inline icons, so all three pick them up. */
(function () {
  'use strict';
  var A = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var ICON = A + '6ada92d5b74ed5fa70f42cca_icon-epilogue.svg';
  var MEDIA = A + '6ad73bd19e796e2ad36a7a97_invictus-media-horizontal-color.svg';
  var TITLE = 'Creating Value Responsibly in the Age of AI';
  var LEDE = 'The fiduciary responsibility of corporations and governments in designing the appropriate guardrails for responsible AI adoption without impeding innovation.';
  var POINTS = ['From AI adoption to AI accountability', 'Governance that enables innovation, not restricts it', 'Eight principles for responsible AI leadership'];
  var points = '<ul role="list" class="solutions-rotator_points">' + POINTS.map(function (p) { return '<li class="sparkle-item">' + p + '</li>'; }).join('') + '</ul>';

  // Home: clone Part V's tab and panel, then swap in the Epilogue's icon, photo and words.
  var tabV = document.getElementById('hpart-tab-future'), panelV = document.getElementById('hpart-panel-future');
  if (tabV && panelV && !document.getElementById('hpart-tab-epilogue')) {
    var tab = tabV.cloneNode(true), panel = panelV.cloneNode(true);
    tab.id = 'hpart-tab-epilogue'; tab.setAttribute('aria-controls', 'hpart-panel-epilogue');
    tab.querySelector('.solutions-rotator_tab-icon').src = ICON;
    tab.querySelector('span:not(.solutions-rotator_progress), p').textContent = 'Epilogue';
    panel.id = 'hpart-panel-epilogue'; panel.setAttribute('aria-labelledby', 'hpart-tab-epilogue');
    var img = panel.querySelector('.parts_media img');
    img.removeAttribute('srcset'); img.removeAttribute('sizes');
    img.src = A + '6ae2e2ccd84ed529bf6abc49_book-launch-biznuvo-signing-2400.jpg';   // 2400 px re-export (29 Oct review, FB-3)
    img.alt = 'Don Rogers signs copies of the book at the BizNuvo Business Truth Platform table';
    var copy = panel.querySelector('.parts_media').nextElementSibling;
    copy.querySelector('.eyebrow').textContent = 'Epilogue';
    copy.querySelector('h3').textContent = TITLE;
    copy.querySelector('.solutions-rotator_text').textContent = LEDE;
    copy.querySelector('.solutions-rotator_points').outerHTML = points;
    var more = copy.querySelector('.text-link');
    more.href = '/book#epilogue'; more.textContent = 'Explore the Epilogue';
    tabV.parentNode.insertBefore(tab, tabV.nextSibling);
    panelV.parentNode.insertBefore(panel, panelV.nextSibling);
  }

  var future = document.getElementById('part-future');
  if (!future || document.getElementById('epilogue')) return;
  var sec = document.createElement('section');
  sec.id = 'epilogue';
  sec.className = 'section_solution section_part section_epilogue' + (future.classList.contains('background-color-alternate') ? '' : ' background-color-alternate');
  sec.setAttribute('aria-labelledby', 'epilogue-title');
  sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-large">' +
    '<div class="epilogue_layout"><div class="solution_intro-text">' +
    '<div class="solution_kicker"><img class="solution_icon" src="' + ICON + '" alt="" width="56" height="56">' +
    '<img class="brand-tag" src="' + MEDIA + '" alt="Invictus Global Media" width="131" height="40"></div>' +
    '<p class="eyebrow">Epilogue</p>' +
    '<h2 id="epilogue-title" class="heading-style-h2 is-solution">' + TITLE + '</h2>' +
    '<p class="text-size-large is-solution">' + LEDE + '</p>' + points +
    '<blockquote class="epilogue_quote"><p>Organizations remain accountable for the decisions they make, regardless of whether those decisions are supported by artificial intelligence. Technology may influence judgment, but it does not replace accountability. The vendor may own the software. Management owns the decision.</p>' +
    '<cite class="thesis_cite"><strong class="thesis_author">Donald B. Rogers, CPA, MA</strong>From <em>Building the Strategic Finance Operating Model</em>, Epilogue</cite></blockquote>' +
    '</div></div></div></div></div>';
  future.parentNode.insertBefore(sec, future.nextSibling);

  var list = document.querySelector('.section_subnav .subnav_list');
  var last = list && list.lastElementChild;
  if (last) {
    var li = last.cloneNode(true), a = li.querySelector('a');
    a.setAttribute('href', '#epilogue'); a.classList.remove('w--current', 'is-current');
    a.innerHTML = '<img class="subnav_icon" src="' + ICON + '" alt="" loading="lazy">Epilogue';
    list.appendChild(li);
  }
})();

/* Quote slideshow (Home): every quote is Don's, so each "From Building the ..." line gets his name above it
   (26 Oct 2026 review, E1). */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.section_thesis .thesis_cite'), function (c) {
    if (!c.querySelector('.thesis_author')) c.insertAdjacentHTML('afterbegin', '<strong class="thesis_author">Donald B. Rogers, CPA, MA</strong>');
  });
})();

/* Same-page anchor links: one smooth scroll (27 Oct 2026 notes). Webflow's own handler re-calls window.scroll
   every frame, which fights `scroll-behavior: smooth` (a ~25 px nudge, a 1-2 s stall, then the jump) and ignores
   scroll-padding, so targets landed under the sticky navbar. Stopping the click before it reaches Webflow lets the
   browser's hash scroll use site.css's smooth scrolling and scroll-padding in one pass. Tab links and bare "#"
   never match, because they have no target element. */
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="#"]');
    if (!a || a.hash.length < 2 || a.host !== location.host || a.pathname !== location.pathname) return;
    if (!document.getElementById(decodeURIComponent(a.hash.slice(1)))) return;
    e.stopPropagation();
  }, true);
})();

/* Hash loads (29 Oct review, PARTA-2): the long pages keep growing after the browser's hash scroll (lazy images,
   icon swaps, reveal layout), so a direct load of /book#chapter-1 re-anchors twice near the bottom of Book. Once
   the page has loaded and stayed still for a moment, land on the target one more time, instantly, unless the
   reader has already started scrolling. scrollIntoView honours the page's scroll-padding. */
(function () {
  'use strict';
  if (!location.hash || location.hash.length < 2) return;
  var el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (!el) return;
  var moved = false;
  function onInput() { moved = true; }
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(function (t) { window.addEventListener(t, onInput, { passive: true, once: true }); });
  window.addEventListener('load', function () {
    var t;
    function arm() { clearTimeout(t); t = setTimeout(land, 400); }
    function land() {
      window.removeEventListener('scroll', arm);
      if (moved) return;
      var root = document.documentElement, prev = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      el.scrollIntoView({ block: 'start', behavior: 'auto' });
      root.style.scrollBehavior = prev;
    }
    window.addEventListener('scroll', arm, { passive: true });
    arm();
  }, { once: true });
})();

/* ---------- 6. Solutions sub-nav: highlight the section in view ---------- */
(function () {
  'use strict';
  var links = document.querySelectorAll('.subnav_link');
  if (!links.length || !('IntersectionObserver' in window)) return;
  var byId = {};
  Array.prototype.forEach.call(links, function (a) { byId[a.getAttribute('href').slice(1)] = a; });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      Array.prototype.forEach.call(links, function (a) { a.classList.remove('is-current'); a.removeAttribute('aria-current'); });
      var a = byId[e.target.id];
      if (a) {
        a.classList.add('is-current'); a.setAttribute('aria-current', 'location');
        // Phone-width strip: scroll it sideways (not the page) so the current link is in view.
        var strip = a.parentElement;
        while (strip && strip !== document.body && strip.scrollWidth <= strip.clientWidth) strip = strip.parentElement;
        if (strip && strip !== document.body) {
          var sr = strip.getBoundingClientRect(), ar = a.getBoundingClientRect();
          strip.scrollTo({ left: strip.scrollLeft + ar.left - sr.left - (sr.width - ar.width) / 2, behavior: 'smooth' });
        }
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  Object.keys(byId).forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
})();

/* ---------- 7. Flip Book: click or tap to see the back cover ---------- */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('[data-book-flip]'), function (book) {
    var label = book.querySelector('[data-book-flip-label]');
    var hint = book.parentElement.querySelector('.book-stage_hint');
    var verb = window.matchMedia('(hover: none)').matches ? 'Tap' : 'Click';
    if (hint) hint.textContent = hint.textContent.replace(/^Click/, verb);
    // Box the cover at the artwork's own proportions (no side crop) and ask for the size it's shown at.
    var cover = book.querySelector('img');
    if (cover) {
      var fit = function () {
        if (cover.naturalWidth) book.style.setProperty('--cover-ratio', cover.naturalWidth + ' / ' + cover.naturalHeight);
        Array.prototype.forEach.call(book.querySelectorAll('img'), function (img) { img.sizes = Math.ceil(book.getBoundingClientRect().width || 300) + 'px'; });
      };
      if (cover.complete) fit(); else cover.addEventListener('load', fit);
    }
    function flip() {
      var flipped = book.classList.toggle('is-flipped');
      book.setAttribute('aria-pressed', String(flipped));
      if (label) label.textContent = flipped ? 'Show the front cover' : 'Show the back cover';
      if (hint) hint.textContent = flipped ? verb + ' the book to see the front cover.' : verb + ' the book for summary and testimonials.';
    }
    book.addEventListener('click', flip);
    // book.html?book=back opens on the back cover (handy for sharing a direct link).
    if (/[?&]book=back(&|$)/.test(location.search)) flip();
  });
})();

/* ---------- 8. Homepage Solutions rotator ----------
   Auto-advances every --rot-dur; a click (or keyboard selection) on any tab
   picks it and pauses. The pause button resumes. Reduced motion starts paused. */
(function () {
  'use strict';

  // Display order for CMS-fed rotators. Webflow can't save the "Sort order" sort on these lists,
  // so both render in the collection's default order and each tab carries its item's
  // Sort order in data-order. Returns item indexes in the order they should be shown.
  function displayOrder(tabs) {
    // Blank Sort order goes last; equal values keep the collection's order (stable on every load).
    function key(k) { var v = parseFloat(tabs[k].getAttribute('data-order')); return isNaN(v) ? Infinity : v; }
    return tabs.map(function (t, k) { return k; }).sort(function (a, b) { return (key(a) - key(b)) || (a - b); });
  }

  // CMS-fed rotators (About > Advisory Board): Webflow renders tabs and panels as two collection
  // lists. Move them into the shape the rotator below expects (tabs side by side in the tablist,
  // panels as direct children of the root) and give them the ids and ARIA the static markup has.
  function prepareCmsRotator(root, r) {
    var tablist = root.querySelector('[role="tablist"]');
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[data-slot="tabs"] [role="tab"]'));
    var panels = Array.prototype.slice.call(root.querySelectorAll('[data-slot="panels"] [role="tabpanel"]'));
    if (!tablist || !tabs.length || tabs.length !== panels.length) return;
    displayOrder(tabs).forEach(function (k, n) {
      var t = tabs[k], p = panels[k], on = n === 0;
      t.id = 'rotator-' + r + '-tab-' + n;
      p.id = 'rotator-' + r + '-panel-' + n;
      t.setAttribute('aria-controls', p.id);
      p.setAttribute('aria-labelledby', t.id);
      t.removeAttribute('href');   // a Webflow link block; without href it no longer jumps to the top
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      p.classList.toggle('is-active', on);
      if (!on) { p.setAttribute('aria-hidden', 'true'); p.setAttribute('inert', ''); }
      // Each profile gets an anchor (#advisor-weisel, #advisor-mora...) so Home's team cards can open it (29 Oct 2026).
      var nm = p.querySelector('h3');
      if (nm && !nm.id) nm.id = 'advisor-' + nm.textContent.split(',')[0].trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '');
      // "Advisory Board Member, Foreword Author" -> tags
      var roles = p.querySelector('[data-advisor-roles]');
      if (roles) {
        var ul = document.createElement('ul');
        ul.className = 'advisors_roles';
        ul.setAttribute('role', 'list');
        roles.textContent.split(',').forEach(function (s) {
          s = s.trim();
          if (!s) return;
          var li = document.createElement('li');
          li.className = 'tag';
          li.textContent = s;
          ul.appendChild(li);
        });
        roles.parentNode.replaceChild(ul, roles);
      }
      // Full biographies show by default (29 Oct 2026): the summary's blank-line breaks become paragraphs, the
      // "Full biography" disclosure is unwrapped and its text follows straight on as one biography.
      var summary = p.querySelector('.advisors_summary'), more = p.querySelector('.advisors_more');
      if (summary || more) {
        var bio = document.createElement('div');
        bio.className = 'advisors_bio';
        if (summary) {
          summary.textContent.split(/\n\s*\n/).forEach(function (para, n) {
            para = para.trim();
            if (!para) return;
            var el = document.createElement('p');
            el.className = 'advisors_bio-p' + (n === 0 ? ' is-lede' : '');
            el.textContent = para;
            bio.appendChild(el);
          });
        }
        var rich = more && more.querySelector('.w-richtext');
        if (rich) Array.prototype.forEach.call(rich.children, function (c) { c.classList.add('advisors_bio-p'); bio.appendChild(c.cloneNode(true)); });
        (summary || more).parentNode.insertBefore(bio, summary || more);
        if (summary) summary.parentNode.removeChild(summary);
        if (more) more.parentNode.removeChild(more);
      }
      tablist.appendChild(t);
      root.appendChild(p);
    });
    Array.prototype.forEach.call(root.querySelectorAll('[data-slot]'), function (s) { s.parentNode.removeChild(s); });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-rotator-cms]'), prepareCmsRotator);

  Array.prototype.forEach.call(document.querySelectorAll('[data-rotator]'), function (root) {
    var tabs = Array.prototype.slice.call(root.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    var btn = root.querySelector('[data-rotator-toggle]');
    var label = btn && btn.querySelector('.sr-only');
    var pauseText = label ? label.textContent : '';   // e.g. "Pause rotating parts"
    var dur = parseFloat(getComputedStyle(root).getPropertyValue('--rot-dur')) * 1000 || 7000;
    var i = 0, timer = null, started = 0, left = dur;
    // Reduced motion and phones start paused (on a phone the reader is usually mid-panel); the play button resumes.
    var paused = window.matchMedia('(prefers-reduced-motion: reduce), (max-width: 767px)').matches;
    var onScreen = true;

    function show(n, focus) {
      left = dur;
      tabs.forEach(function (t, k) {
        var on = k === n;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        // Panels stay in the layout and crossfade; inactive ones are inert and hidden from screen readers.
        panels[k].classList.toggle('is-active', on);
        panels[k].setAttribute('aria-hidden', String(!on));
        if (on) panels[k].removeAttribute('inert'); else panels[k].setAttribute('inert', '');
      });
      i = n;
      if (focus) tabs[n].focus();
      // Restart the progress line for the newly active tab.
      var bar = tabs[n].querySelector('.solutions-rotator_progress');
      if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; }
      // Keep the active tab visible inside the (phone-width) tab strip by scrolling only
      // the strip sideways. scrollIntoView would also scroll the whole page to the
      // rotator on load and on every auto-advance.
      var strip = tabs[n].parentElement, t = tabs[n];
      if (strip.scrollWidth > strip.clientWidth) {
        strip.scrollTo({ left: t.offsetLeft - strip.offsetLeft - (strip.clientWidth - t.offsetWidth) / 2, behavior: focus ? 'smooth' : 'auto' });
      }
    }
    var hold = false;   // a reader's pointer or focus is inside, or it's off screen: don't switch under them
    // The progress line's CSS animation pauses with the rotator, so the timer keeps the time it had left
    // and resumes from there; the line and the switch stay in step.
    function schedule() {
      clearTimeout(timer);
      var still = paused || hold || !onScreen;
      root.classList.toggle('is-held', still && !paused);
      if (still) return;
      started = Date.now();
      timer = setTimeout(function () { show((i + 1) % tabs.length); schedule(); }, left);
    }
    function holdOn() { if (!hold && !paused && onScreen) left = Math.max(0, left - (Date.now() - started)); hold = true; schedule(); }
    function holdOff() { hold = false; schedule(); }
    function setPaused(p) {
      paused = p;
      root.classList.toggle('is-running', !p);
      if (btn) btn.setAttribute('aria-pressed', String(p));
      if (label) label.textContent = p ? pauseText.replace('Pause', 'Play') : pauseText;
      if (!p) show(i);           // restart the progress line from zero
      schedule();
    }

    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { show(k); setPaused(true); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (e.key === 'Home') { e.preventDefault(); show(0, true); setPaused(true); }
        else if (e.key === 'End') { e.preventDefault(); show(tabs.length - 1, true); setPaused(true); }
        else if (d) { e.preventDefault(); show((k + d + tabs.length) % tabs.length, true); setPaused(true); }
      });
    });
    if (btn) btn.addEventListener('click', function () { setPaused(!paused); });
    root.addEventListener('mouseenter', holdOn);
    root.addEventListener('mouseleave', holdOff);
    root.addEventListener('focusin', holdOn);
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) holdOff(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        var vis = es[0].isIntersecting;
        if (vis === onScreen) return;
        if (!vis && !hold && !paused) left = Math.max(0, left - (Date.now() - started));
        onScreen = vis; schedule();
      }, { threshold: 0.2 }).observe(root);
    }
    // Opening a full biography means they're reading: stop rotating.
    Array.prototype.forEach.call(root.querySelectorAll('details'), function (d) { d.addEventListener('toggle', function () { if (d.open) setPaused(true); }); });
    setPaused(paused);
  });

  // /about#advisor-mora: select that profile (and stop rotating); the panel system then opens its tab and scrolls.
  function openProfile() {
    if (!/^#advisor-[a-z]+$/.test(location.hash)) return;
    var h = document.getElementById(location.hash.slice(1)), pnl = h && h.closest('[role="tabpanel"]');
    var tab = pnl && document.querySelector('[role="tab"][aria-controls="' + pnl.id + '"]');
    if (tab && tab.getAttribute('aria-selected') !== 'true') tab.click();
  }
  openProfile();
  window.addEventListener('hashchange', openProfile);
})();

/* ---------- 9. Inline silent videos: play only while on screen, with pause ---------- */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  Array.prototype.forEach.call(document.querySelectorAll('[data-inline-video]'), function (box) {
    var v = box.querySelector('video'), btn = box.querySelector('[data-inline-video-toggle]');
    var label = btn && btn.querySelector('.sr-only');
    var userPaused = reduce, visible = false;
    function sync() {
      var play = visible && !userPaused;
      if (play) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.muted = true; v.loop = true; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
      if (btn) { btn.setAttribute('aria-pressed', String(userPaused)); if (label) label.textContent = userPaused ? 'Play video' : 'Pause video'; }
    }
    if (btn) btn.addEventListener('click', function () { userPaused = !userPaused; sync(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { threshold: 0.25 }).observe(box);
    } else { visible = true; sync(); }
  });
})();

/* ---------- 9b. Book reviews (3 Nov 2026, Don): "What readers are saying" ----------
   Dr. Mishra's review as a featured card, then five more Amazon reviews, quoted word for word (cut only with ellipses), in a copy of the Endorsements carousel so it
   looks and moves the same. Readers have no photo, so the slide is the quote panel alone (.is-review). Built before
   the carousel code (10) so that code starts it like the CMS one. Lee's review is left out (photo-subject rule);
   Maurice Pierre's is left out because his endorsement already uses the same words. */
(function () {
  'use strict';
  if (!/^\/book\/?$/.test(location.pathname)) return;
  var endorse = Array.prototype.filter.call(document.querySelectorAll('main section'), function (s) {
    var e = s.querySelector('.eyebrow');
    return e && /^endorsements/i.test(e.textContent.trim()) && s.querySelector('[data-insights-carousel]');
  })[0];
  if (!endorse) return;
  var AMAZON = 'https://a.co/d/08g6fGrb';
  var REVIEWS = [
    ['John W.', 'Excellent comprehensive review of how to drive a successful Finance function… This is a must read for any Finance Executive.'],
    ['Erik', 'Rather than focusing solely on technology or process improvement, Don brings together strategy, talent, governance, data, analytics, artificial intelligence, and organizational change into an integrated framework.'],
    ['alalonks', 'This book does a fantastic job of demystifying how modern AI applies to financial systems and processes… Highly recommended for anyone looking to navigate the future of finance!'],
    ['Alexander C. Aviles', 'The principles and lessons taught in this book are applicable across the spectrum of businesses beyond Finance. AI is here to stay, but it does not substitute for a broken model.'],
    ['Larry Negron', 'Technology alone cannot transform a business. The organization must also transform how its people, processes, data, governance, and technology work together.']
  ];
  var sec = endorse.cloneNode(true);
  sec.classList.add('section_reviews');
  // The scroll reveal (3) has already marked the original's blocks hidden-until-seen; the copy has no observer, so it
  // would stay hidden. It simply shows.
  Array.prototype.forEach.call(sec.querySelectorAll('[data-reveal], [data-reveal-img], [data-reveal-band]'), function (el) {
    el.removeAttribute('data-reveal'); el.removeAttribute('data-reveal-img'); el.removeAttribute('data-reveal-band'); el.classList.remove('is-revealed');
  });
  Array.prototype.forEach.call([sec].concat(Array.prototype.slice.call(sec.querySelectorAll('[id]'))), function (el) { el.removeAttribute('id'); });
  sec.querySelector('.eyebrow').textContent = 'Book reviews';
  var h = sec.querySelector('h2'); h.textContent = 'What readers are saying'; h.id = 'reviews-title';
  sec.setAttribute('aria-labelledby', 'reviews-title');
  var root = sec.querySelector('[data-insights-carousel]');
  root.setAttribute('aria-label', 'Reader reviews');
  var track = root.querySelector('.insights-carousel_track');
  while (track.firstChild) track.removeChild(track.firstChild);
  REVIEWS.forEach(function (r) {
    var s = document.createElement('div');
    s.className = 'insights-carousel_slide endorse_slide is-review';
    s.setAttribute('role', 'listitem'); s.setAttribute('aria-roledescription', 'slide');
    s.innerHTML = '<div class="endorse_panel"><span aria-hidden="true" class="endorse_mark">“</span>' +
      '<p class="review_stars"><span aria-hidden="true">★★★★★</span><span class="sr-only">5 out of 5 stars</span></p>' +
      '<blockquote class="endorse_quote"><p class="endorse_quote-text">' + r[1] + '</p></blockquote>' +
      '<div class="endorse_caption"><strong class="endorse_name">' + r[0] + '</strong><span class="endorse_role">Amazon review</span></div></div>';
    track.appendChild(s);
  });
  // Dr. Mishra's review (5 Nov 2026, Don: "it is a really good review"): direct quotes only, under the review's own
  // headings, as a featured card above the carousel. The bold leads are his own opening words for each point.
  var feature = document.createElement('article');
  feature.className = 'review_feature';
  feature.innerHTML = '<p class="review_stars"><span aria-hidden="true">★★★★★</span><span class="sr-only">5 out of 5 stars</span></p>' +
    '<h3 class="review_feature-title">From boardroom to classroom: a practical, honest, AI-ready finance blueprint</h3>' +
    '<p class="review_feature-lede">“I read this book from two angles: as a professor of Mergers and Acquisitions and Corporate Restructuring at Rutgers, and as a Finance Transformation SME in an AI practice. Few business books are useful in both settings. This one is.”</p>' +
    '<p class="review_feature-text">“Don Rogers’ core argument is simple and, in my experience, correct: the operating model has become the constraint.”</p>' +
    '<div class="review_feature-grid"><div><p class="review_feature-head">What stands out</p><ul class="review_feature-list" role="list">' +
    '<li>“<strong>Finance as a system, not a set of projects.</strong> The maturity model (Ch. 4) gives leaders an honest view of where they stand.”</li>' +
    '<li>“<strong>‘Stories From the Field’ feel real.</strong> … Practitioners will recognize every one.”</li>' +
    '<li>“<strong>Part IV is the strongest section.</strong> The chapters on why transformations fail, culture as a control environment, the Transformation Management Office (TMO), and budget cuts to change enablement are some of the most practical writing on the human side of change I’ve read.”</li>' +
    '<li>“<strong>The AI coverage is disciplined, not hype.</strong> Built on NIST’s AI RMF and COSO, it insists AI output be treated ‘as evidence to be evaluated, not truth to be accepted.’ That’s exactly the conversation CFOs and audit committees need right now.”</li>' +
    '</ul></div><div><p class="review_feature-head">Why I use it in my courses</p>' +
    '<p class="review_feature-text">“Standard M&amp;A texts cover strategy, valuation, and deal structure well but say much less about what happens after signing, which is where deal value is often lost. … My students respond well because the book connects course frameworks to the work they’ll actually do.”</p>' +
    '<p class="review_feature-head">Who should read it</p>' +
    '<p class="review_feature-text">“CFOs and finance leaders, consultants in transformation, M&amp;A integration, and AI, PE operating partners, and advanced business students. Highly recommended.”</p></div></div>' +
    '<p class="review_feature-close">“As a blueprint for designing, governing, and leading a modern finance function, it’s complete, clear, and honest about why transformations fail.”</p>' +
    '<div class="endorse_caption"><strong class="endorse_name">Dr. Abhishek Mishra</strong><span class="endorse_role">Amazon review</span></div>';
  root.parentNode.insertBefore(feature, root);

  var more = document.createElement('p');
  more.className = 'reviews_more';
  more.innerHTML = '<a class="button is-secondary" href="' + AMAZON + '" target="_blank" rel="noopener">Read all reviews on Amazon<span class="sr-only"> (opens Amazon)</span></a>';
  root.insertAdjacentElement('afterend', more);
  endorse.insertAdjacentElement('afterend', sec);
})();

/* ---------- 10. Insights carousel (New from Invictus Global Advisors) ----------
   Auto-advances every 7 s with a layered crossfade. Arrows and dots jump to a card
   and pause, so the reader isn't interrupted; the pause button resumes. */
(function () {
  'use strict';
  // I-01: the section title is static Webflow text; keep it in step if the old wording is still published.
  var ft = document.getElementById('featured-title');
  if (ft && /^\s*New from Don\s*$/.test(ft.textContent)) ft.textContent = 'New from Invictus Global Advisors';
  // Webflow CMS renders every slide from one template, so the per-slide state the static
  // markup carried (first slide active, others hidden, alternating layout) is set here.
  function prepareCmsSlides(slides) {
    Array.prototype.forEach.call(slides, function (s, k) {
      if (k === 0) s.classList.add('is-active');
      else { s.setAttribute('aria-hidden', 'true'); s.setAttribute('inert', ''); }
      if (k % 2 === 1) {   // alternate photo side by position, so reordering in the CMS keeps the rhythm
        s.classList.add('is-reversed');
        Array.prototype.forEach.call(s.querySelectorAll('.endorse_photo, .endorse_panel'), function (el) { el.classList.add('is-end'); });
      }
      s.setAttribute('aria-label', (k + 1) + ' of ' + slides.length);
    });
  }
  // Keep one dot per slide when Don adds or removes endorsements in the CMS.
  function matchDots(root, count) {
    var dots = root.querySelectorAll('[data-carousel-to]');
    if (!dots.length || dots.length === count) return;
    var group = dots[0].parentNode;
    Array.prototype.forEach.call(dots, function (d, k) { if (k) group.removeChild(d); });
    for (var k = 1; k < count; k++) {
      var d = dots[0].cloneNode(true);
      d.classList.remove('is-active'); d.removeAttribute('aria-current');
      group.appendChild(d);
    }
    Array.prototype.forEach.call(group.querySelectorAll('[data-carousel-to]'), function (d, k) {
      d.setAttribute('data-carousel-to', k);
      d.setAttribute('aria-label', 'Show endorsement ' + (k + 1) + ' of ' + count);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-insights-carousel]'), function (root) {
    var slides = root.querySelectorAll('.insights-carousel_slide');
    if (!root.querySelector('.insights-carousel_slide.is-active')) prepareCmsSlides(slides);
    matchDots(root, slides.length);
    var dots = root.querySelectorAll('[data-carousel-to]');
    var btn = root.querySelector('[data-carousel-toggle]'), label = btn && btn.querySelector('.sr-only');
    var i = 0, timer = null, leaveTimer = null, HOLD = +root.getAttribute('data-hold') || 7000;
    var paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(n) {
      n = (n + slides.length) % slides.length;
      if (n === i) return;
      var from = slides[i], to = slides[n];
      Array.prototype.forEach.call(slides, function (s) { s.classList.remove('is-leaving'); });
      clearTimeout(leaveTimer);
      from.classList.remove('is-active'); from.classList.add('is-leaving');
      from.setAttribute('aria-hidden', 'true'); from.setAttribute('inert', '');
      to.classList.add('is-active'); to.removeAttribute('aria-hidden'); to.removeAttribute('inert');
      leaveTimer = setTimeout(function () { from.classList.remove('is-leaving'); }, 850);
      Array.prototype.forEach.call(dots, function (d, k) {
        d.classList.toggle('is-active', k === n);
        if (k === n) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
      });
      i = n;
    }
    var hold = false;   // pointer or focus inside: don't change slides under the reader
    function schedule() { clearInterval(timer); timer = (paused || hold) ? null : setInterval(function () { show(i + 1); }, HOLD); }
    function setPaused(p) {
      paused = p; schedule();
      if (btn) { btn.setAttribute('aria-pressed', String(p)); if (label) label.textContent = p ? 'Play carousel' : 'Pause carousel'; }
    }
    function jump(n) { show(n); setPaused(true); }
    Array.prototype.forEach.call(dots, function (d) { d.addEventListener('click', function () { jump(+d.getAttribute('data-carousel-to')); }); });
    var prev = root.querySelector('[data-carousel-prev]'), next = root.querySelector('[data-carousel-next]');
    if (prev) prev.addEventListener('click', function () { jump(i - 1); });
    if (next) next.addEventListener('click', function () { jump(i + 1); });
    if (btn) btn.addEventListener('click', function () { setPaused(!paused); });
    root.addEventListener('mouseenter', function () { hold = true; clearTimeout(timer); });
    root.addEventListener('mouseleave', function () { hold = false; schedule(); });
    root.addEventListener('focusin', function () { hold = true; clearTimeout(timer); });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { hold = false; schedule(); } });
    // Opening a full biography means they're reading: stop rotating.
    Array.prototype.forEach.call(root.querySelectorAll('details'), function (d) { d.addEventListener('toggle', function () { if (d.open) setPaused(true); }); });
    setPaused(paused);
  });

  /* ---------- 11. Contact form: topic cards, ?topic= pre-select, demo submit ---------- */
  var cform = document.querySelector('[data-contact-form]');
  if (cform) {
    var sel = cform.querySelector('select');
    // Webflow's API can't set select options, so the Topic select carries them as
    // data-options="value:Label|value:Label" ("" value first for the placeholder).
    if (sel && sel.hasAttribute('data-options')) {
      sel.innerHTML = '';
      sel.getAttribute('data-options').split('|').forEach(function (pair) {
        var k = pair.indexOf(':');
        sel.appendChild(new Option(pair.slice(k + 1), pair.slice(0, k)));
      });
    }
    var cards = document.querySelectorAll('[data-topic]');
    // Fields marked data-show-topic="keynote" (event date, audience size) show only for
    // that topic; hidden ones are disabled so they are neither required nor sent.
    var extras = cform.querySelectorAll('[data-show-topic]');
    function pick(v) {
      sel.value = v;
      Array.prototype.forEach.call(cards, function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-topic') === v)); });
      Array.prototype.forEach.call(extras, function (x) {
        var on = x.getAttribute('data-show-topic').split(' ').indexOf(v) > -1;
        x.style.display = on ? '' : 'none';
        Array.prototype.forEach.call(x.querySelectorAll('input,select,textarea'), function (f) { f.disabled = !on; });
      });
    }
    pick(sel.value);
    Array.prototype.forEach.call(cards, function (c) {
      c.addEventListener('click', function () { pick(c.getAttribute('data-topic')); cform.querySelector('textarea').focus(); });
    });
    sel.addEventListener('change', function () { pick(sel.value); });
    var m = /[?&]topic=([a-z]+)/.exec(location.search);
    if (m && sel.querySelector('option[value="' + m[1] + '"]')) pick(m[1]);
    // In Webflow the native form handler sends the message; the prototype only shows a demo note.
    if (!cform.closest('.w-form')) {
      cform.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!cform.checkValidity()) { cform.reportValidity(); return; }
        var msg = cform.querySelector('.form_message'); msg.hidden = false; msg.focus();
      });
    }
  }
  // Webflow gives API-built inputs a default "Example text" placeholder; the design has none.
  // Skip link for keyboard users (the prototype has one in its HTML; on Webflow it is added here).
  if (document.getElementById('main') && !document.querySelector('.skip-link')) {
    var skip = document.createElement('a');
    skip.className = 'skip-link'; skip.href = '#main'; skip.textContent = 'Skip to content';
    document.body.insertBefore(skip, document.body.firstChild);
  }
  // F-18: <main> must be focusable so "Skip to content" moves focus there in every browser.
  var mainEl = document.getElementById('main');
  if (mainEl && !mainEl.hasAttribute('tabindex')) mainEl.setAttribute('tabindex', '-1');
  // Webflow's API drops target="_blank"; external links marked rel="noopener" are the ones meant to open a new tab.
  Array.prototype.forEach.call(document.querySelectorAll('a[rel~="noopener"]:not([target])'), function (a) {
    if (a.hostname && a.hostname !== location.hostname) a.target = '_blank';
  });
  Array.prototype.forEach.call(document.querySelectorAll('input[placeholder], textarea[placeholder]'), function (i) {
    if (/^example text$/i.test(i.getAttribute('placeholder'))) i.removeAttribute('placeholder');
  });
})();

/* ---------- 12. Scrollable strips: fade the edge while more is hidden ---------- */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.solutions-rotator_tabs, .subnav_list'), function (strip) {
    function update() { strip.classList.toggle('has-more', getComputedStyle(strip).display !== 'grid' && strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 4); }
    strip.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });
})();

/* Sharp images. Webflow writes each image's `sizes` hint from its width in the Designer, which is wrong for
   full-bleed header slides (measured while hidden: "360px", or capped at the 1152px container), so browsers
   fetched a 500px file and stretched it across the screen. The header photo/slides (.header-media_media) are always viewport-wide (the 3D book beside them is not); any other
   image whose fixed-pixel hint is narrower than it really renders gets its true width. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.header-media_media img[srcset]'), function (img) {
    img.sizes = '100vw';
  });
  function fix() {
    Array.prototype.forEach.call(document.querySelectorAll('img[srcset][sizes]'), function (img) {
      var w = img.getBoundingClientRect().width, hint = /^(\d+)px$/.exec(img.getAttribute('sizes').trim());
      if (hint && w > +hint[1] * 1.25) img.sizes = Math.ceil(w) + 'px';
    });
  }
  if (document.readyState === 'complete') fix(); else window.addEventListener('load', fix);
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fix, 300); });
})();

/* Navy photo backgrounds. Article title cards (items with no image of their own) and the closing CTA bands get a
   greyscale FiDi / Wall Street photo under a navy wash; logo, label and watermark stay on top (styles in site.min.css).
   Photos: Unsplash License (free commercial use), uploaded to Webflow Assets. Each article is matched by its link's
   slug; new articles rotate through the pool by a hash of their link, so a card always keeps the same photo. */
(function () {
  'use strict';
  var CDN = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var P = {
    nyseFlags: '6ad7e6cc1726f36416a6ff25_stock-nyse-flags-1200.webp',
    nyseColumns: '6ad7e6ce9f665c0eba2f835b_stock-nyse-columns-1200.webp',
    wallStFlags: '6ad7e6d29f665c0eba2f8461_stock-wall-st-flags-1200.webp',
    towersUp: '6ad7e6d426cdd50f5461e39b_stock-fidi-towers-up-1200.webp',
    towerAbove: '6ad7e6d6c3c79a2ed4216338_stock-tower-from-above-1200.webp',
    skyline: '6ad7e6d89f665c0eba2f85dc_stock-lower-manhattan-bridge-1200.webp',
    night: '6ad7e6da2517562e78f1c670_stock-manhattan-night-1200.webp',
    crossing: '6ad7e6dd0ac07a1041cc4407_stock-fidi-crossing-1200.webp',
    nyseBw: '6ad7e6dfc1ec8cb701ebac3a_stock-nyse-bw-2000.webp',
    pediment: '6ad7e6e13d358418e753f47d_stock-nyse-pediment-2000.webp',
    federalHall: '6ad7e6e474c7295f8a85ece8_stock-federal-hall-2000.webp',
    towersCloudy: '6ad7eaa4a5eb2a7d97cd99fa_stock-towers-cloudy-sky-2000.webp',
    manhattanWater: '6ad7eb4319c89c27a3d3ee4e_stock-lower-manhattan-water-2000.webp',
    glassTower: '6ad7eb4319c89c27a3d3ee8f_stock-glass-tower-up-2000.webp'
  };
  // Articles matched to a photo by subject (Substack post slug -> photo).
  var ARTICLE = {
    'ignorance-arrogance-and-the-danger': 'skyline',
    'introducing-the-strategic-finance': 'crossing',
    'finance-in-2026-the-issues-cfos-cant': 'night',
    'building-the-strategic-finance-operating-b21': 'nyseColumns',
    'greenland-denmark-and-the-strategic': 'wallStFlags',
    'ai-wont-fix-finance-your-operating': 'towersUp',
    'the-operating-model-has-become-the-b2e': 'towerAbove',
    'perspectives-on-dataikus-global-ai': 'nyseFlags'
  };
  // Closing CTA band per page.
  // No photos with signage or lettering: it competes with the heading.
  var BAND = { home: 'pediment', book: 'nyseBw', solutions: 'towersCloudy', about: 'manhattanWater', education: 'federalHall', insights: 'glassTower', 'why-invictus': 'skyline', speaking: 'night' };
  var POOL = Object.keys(P);
  // Webflow's responsive copies (29 Oct review, FB-2): every pool file has -p-500/800/1080 (and -p-1600 for the 2000
  // masters), checked against the CDN; only those widths below the master's are offered, plus the master itself.
  var COPIES = [500, 800, 1080, 1600];
  function srcset(file) {
    var m = /-(\d+)\.webp$/.exec(file);
    if (!m) return '';
    var max = +m[1], base = file.slice(0, -5);
    return COPIES.filter(function (w) { return w < max; }).map(function (w) { return CDN + base + '-p-' + w + '.webp ' + w + 'w'; })
      .concat(CDN + file + ' ' + max + 'w').join(', ');
  }

  function add(host, file, lazy, sizes) {
    var img = document.createElement('img');
    img.className = 'navy-photo'; img.alt = ''; img.decoding = 'async';
    if (lazy) img.loading = 'lazy';
    var set = srcset(file);
    if (set) { img.setAttribute('sizes', sizes || '100vw'); img.setAttribute('srcset', set); }
    img.src = CDN + file;
    var tint = document.createElement('div'), shade = document.createElement('div');
    tint.className = 'navy-photo-tint'; shade.className = 'navy-photo-shade';
    tint.setAttribute('aria-hidden', 'true'); shade.setAttribute('aria-hidden', 'true');
    host.insertBefore(shade, host.firstChild);
    host.insertBefore(tint, host.firstChild);
    host.insertBefore(img, host.firstChild);
    host.classList.add('has-photo');
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

  Array.prototype.forEach.call(document.querySelectorAll('.insights_title-card'), function (card) {
    if (card.classList.contains('has-photo')) return;
    // Skip cards whose own image is showing (Webflow hides the overlay when the Image field is empty).
    var own = card.querySelector('.is-overlay');
    if (own && own.getAttribute('src') && getComputedStyle(own).display !== 'none') return;
    var link = card.closest('a'), href = link ? link.getAttribute('href') || '' : '';
    var slug = (/\/p\/([^/?#]+)/.exec(href) || [])[1] || href;
    // Widest card on desktop is the Recent carousel's (36vw at 1440); below 992 px the carousel cards run full width.
    add(card, P[ARTICLE[slug]] || P[POOL[hash(slug) % POOL.length]], true, '(min-width: 992px) 36vw, 90vw');
  });

  var path = location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/');
  var page = /\/$/.test(path) ? 'home' : path.split('/').pop();
  var band = document.querySelector('.section_cta-billboard');
  if (band && BAND[page]) {
    add(band, P[BAND[page]], true);
    // The compass watermark, as in the prototype (the Webflow bands were built without it).
    if (!band.querySelector('.watermark, .navy-photo-mark')) {
      var mark = document.createElement('img');
      mark.className = 'navy-photo-mark'; mark.alt = ''; mark.loading = 'lazy';
      mark.src = CDN + '6ad74039901b9d5cec618f4e_watermark-mark-light.svg';
      band.querySelector('.navy-photo-shade').insertAdjacentElement('afterend', mark);
    }
  }
})();

/* "Watch on YouTube" buttons get YouTube red and the same play logo as the footer icon. */
(function () {
  'use strict';
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M23.5 6.19a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 0 0 .5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 0 0 2.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z"/></svg>';
  Array.prototype.forEach.call(document.querySelectorAll('a.button[href*="youtube.com"]'), function (a) {
    if (a.classList.contains('is-youtube')) return;
    a.classList.remove('is-secondary');
    a.classList.add('is-youtube');
    a.insertAdjacentHTML('afterbegin', ICON);
  });
})();

/* "Follow on Instagram" and "Follow on TikTok" buttons (I-02, 31 Oct 2026): the Media & Insights closing CTA asks readers
   to follow on all five channels. Like the YouTube button, each takes its platform's colours and logo (the logo is
   copied from the footer's social icon so the two always match; a plain fallback is used if the footer has none). */
(function () {
  'use strict';
  var FALLBACK = {
    instagram: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect stroke-width="2" stroke="currentColor" fill="none" rx="5" height="17" width="17" y="3.5" x="3.5"></rect><circle stroke-width="2" stroke="currentColor" fill="none" r="3.8" cy="12" cx="12"></circle><circle fill="currentColor" r="1.2" cy="6.8" cx="17.2"></circle></svg>',
    tiktok: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-width="2.4" stroke="currentColor" fill="none" d="M14 3v11.2a3.3 3.3 0 1 1-3.3-3.3"></path><path stroke-linecap="round" stroke-width="2.4" stroke="currentColor" fill="none" d="M14 3c.4 2.6 2.1 4.2 4.8 4.4"></path></svg>'
  };
  var LABEL = { instagram: 'Follow on Instagram', tiktok: 'Follow on TikTok' };
  Object.keys(FALLBACK).forEach(function (key) {
    var foot = document.querySelector('.footer_social-button[href*="' + key + '.com"] svg');
    var icon = foot ? foot.outerHTML.replace(/\s(class|height|width)="[^"]*"/g, '') : FALLBACK[key];
    Array.prototype.forEach.call(document.querySelectorAll('a.button[href*="' + key + '.com"]'), function (a) {
      if (a.classList.contains('is-' + key)) return;
      a.classList.remove('is-secondary');
      a.classList.add('is-' + key);
      if (!a.textContent.trim()) a.insertAdjacentHTML('beforeend', '<span>' + LABEL[key] + '</span>');
      a.insertAdjacentHTML('afterbegin', icon);
      if (!a.querySelector('.sr-only')) a.insertAdjacentHTML('beforeend', '<span class="sr-only"> (opens in a new tab)</span>');
    });
  });
})();

/* Insight card details (Webflow). Each card's meta row carries the CMS Tags, Topics and Minutes as plain text in
   [data-meta] spans; this turns them into the prototype's pills and "N min read". Empty fields leave nothing behind. */
(function () {
  'use strict';
  var TAGCLASS = { 'new': 'is-new', 'popular': 'is-popular', 'most discussed': 'is-discussed' };
  Array.prototype.forEach.call(document.querySelectorAll('.insights_meta [data-meta]'), function (span) {
    var meta = span.parentNode, kind = span.getAttribute('data-meta'), text = span.textContent.trim();
    var time = meta.querySelector('time');
    meta.removeChild(span);
    if (!text) return;
    if (kind === 'minutes') {
      var n = parseInt(text, 10);
      if (n > 0) { var read = document.createElement('span'); read.textContent = n + ' min read'; meta.appendChild(read); }
      return;
    }
    text.split(',').forEach(function (word) {
      word = word.trim();
      if (!word) return;
      var pill = document.createElement('span');
      pill.className = 'tag ' + (kind === 'topics' ? 'is-topic' : (TAGCLASS[word.toLowerCase()] || ''));
      pill.textContent = word;
      meta.insertBefore(pill, time);  // pills sit between the type and the date, as in the prototype
    });
  });
  // Date and read time always start their own row, so titles in a row of cards line up.
  Array.prototype.forEach.call(document.querySelectorAll('.insights_meta'), function (meta) {
    var time = meta.querySelector('time');
    if (!time || meta.querySelector('.insights_meta-break')) return;
    var br = document.createElement('span'); br.className = 'insights_meta-break'; br.setAttribute('aria-hidden', 'true');
    meta.insertBefore(br, time);
  });
})();

/* Media & Insights archive (Webflow). The CMS lists (Insights, Press Releases) and the static Book card sit
   in one [data-insights-list] grid; their cards carry data-type / data-date bound from the CMS. This puts
   every card in date order (newest first), then filters by type with a "Show more" step of 12.
   The prototype page renders from JSON in insights.js instead, so this only runs on CMS markup. */
(function () {
  'use strict';
  var root = document.querySelector('[data-insights-list]');
  var group = document.querySelector('[data-insights-filter]');
  if (!root || !group || !root.querySelector('.w-dyn-item')) return;
  var status = document.querySelector('[data-insights-status]');
  var more = document.querySelector('[data-insights-more]');
  var names = { all: 'insights', article: 'articles', video: 'videos', press: 'press releases', publication: 'publications', community: 'community stories' };
  var PAGE = 12, limit = PAGE;
  var current = ((/[?&]filter=(\w+)/.exec(location.search) || [])[1]) || 'all';
  if (!names[current]) current = 'all';

  // One flat, date-ordered list: each card's item (CMS item or the static wrapper) becomes a direct child.
  var items = Array.prototype.map.call(root.querySelectorAll('[data-type]'), function (card) {
    var item = card.closest('.w-dyn-item') || card;
    item.setAttribute('data-type', (card.getAttribute('data-type') || '').trim().toLowerCase());
    // Press cards link to their own release page; the API can't bind a per-item page link, so the slug is bound instead.
    var slug = card.getAttribute('data-press-slug');
    if (slug) card.setAttribute('href', '/press/' + slug);
    item.setAttribute('role', 'listitem');
    return { el: item, t: Date.parse(card.getAttribute('data-date')) || 0 };
  });
  // Community (a Type option) is new: its button stays hidden until the first Community item is published,
  // so the live page never offers an empty category.
  Array.prototype.forEach.call(group.querySelectorAll('[data-filter="community"]'), function (b) {
    var has = items.some(function (it) { return it.el.getAttribute('data-type') === 'community'; });
    b.style.display = has ? '' : 'none';   // the button class sets display, which would beat [hidden]
    if (!has && current === 'community') current = 'all';
  });
  items.sort(function (a, b) { return b.t - a.t; });
  items.forEach(function (it) { root.appendChild(it.el); });
  Array.prototype.forEach.call(root.querySelectorAll('.w-dyn-list'), function (w) { w.parentNode.removeChild(w); });

  // A filter with nothing in it yet (e.g. Press before the first release) gets a friendly note instead of a blank grid.
  var empty = document.createElement('p');
  empty.className = 'insights_empty';
  empty.hidden = true;
  root.parentNode.insertBefore(empty, root.nextSibling);

  function apply(type) {
    current = type;
    var shown = 0, matched = 0;
    items.forEach(function (it) {
      var match = type === 'all' || it.el.getAttribute('data-type') === type;
      if (match) matched++;
      it.el.hidden = !(match && matched <= limit);
      if (!it.el.hidden) shown++;
    });
    Array.prototype.forEach.call(group.querySelectorAll('[data-filter]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-filter') === type));
    });
    if (more) more.hidden = matched <= limit;
    if (status) status.textContent = 'Showing ' + shown + ' of ' + matched + ' ' + (matched === 1 ? names[type].replace(/s$/, '') : names[type]) + '.';
    empty.hidden = matched > 0;
    if (!matched) empty.innerHTML = 'No ' + names[type] + ' yet. For the latest, <a class="text-link" href="https://donrogers13.substack.com/" rel="noopener" target="_blank">follow Invictus Global Advisors on Substack</a>.';
  }
  group.addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]');
    if (!b) return;
    e.preventDefault();
    limit = PAGE; apply(b.getAttribute('data-filter'));
    // Keep the address shareable: ?filter=video etc. ("All" clears it).
    var f = b.getAttribute('data-filter');
    try { history.replaceState(null, '', location.pathname + (f === 'all' ? '' : '?filter=' + f) + location.hash); } catch (err) {}
  });
  if (more) more.addEventListener('click', function (e) { e.preventDefault(); limit += PAGE; apply(current); });
  apply(current);
})();

/* Newsletter tab as a feed of Don's latest Substack posts (29 Oct 2026). Substack's RSS can't be read from the
   browser (no CORS), so the feed comes from the Substack articles already in the CMS archive above (date-sorted):
   the newest as a featured card, the next five as a list, with links to his full Substack and to subscribe. The
   original signup panel moves below every tab (panel config "after"). Runs before the panel system. */
(function () {
  'use strict';
  var list = document.querySelector('[data-insights-list]'), anchor = document.getElementById('all-insights');
  if (!list || !anchor) return;
  var SUB = 'https://donrogers13.substack.com/';
  var seen = {}, posts = [];
  Array.prototype.forEach.call(list.querySelectorAll('a[href*="substack.com/p/"]'), function (a) {
    var href = a.getAttribute('href').split('?')[0];
    if (seen[href]) return; seen[href] = 1;
    var q = function (sel) { var e = a.querySelector(sel); return e && !e.classList.contains('w-dyn-bind-empty') ? e.textContent.trim() : ''; };
    var img = a.querySelector('img.image-cover');
    posts.push({ href: href, title: q('h3'), sub: q('.insights_text'), date: q('time') || a.getAttribute('data-date') || '',
      t: Date.parse(a.getAttribute('data-date')) || 0, topics: q('[data-meta="topics"]'), min: q('[data-meta="minutes"]'),
      img: img && !img.classList.contains('w-dyn-bind-empty') ? img.getAttribute('src') : '' });
  });
  if (!posts.length) return;
  posts.sort(function (a, b) { return b.t - a.t; });
  posts = posts.slice(0, 6);
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function meta(p) { return [p.date, p.min ? p.min + ' min read' : '', p.topics].filter(Boolean).map(esc).join(' · '); }
  var lead = posts[0];
  var sec = document.createElement('section');
  sec.id = 'newsletter-feed';
  sec.className = 'section_substack-feed';
  sec.setAttribute('aria-labelledby', 'substack-feed-title');
  sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-large">' +
    '<div class="section-header is-split substack-feed_head"><div><p class="eyebrow">From the Substack</p>' +
    '<h2 id="substack-feed-title" class="heading-style-h2">Latest writing</h2>' +
    '<p class="text-size-medium is-muted">The most recent essays on finance, operating models, and AI, as published on Substack.</p></div>' +
    '<div class="button-group"><a class="button is-substack" data-keep href="' + SUB + '" target="_blank" rel="noopener">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4h14v2.2H5zM5 8.2h14v2.2H5zM5 12.4h14V20l-7-3.9L5 20z"/></svg>' +
    '<span>View the full Substack</span><span class="sr-only"> (opens in a new tab)</span></a>' +
    '<a class="button is-secondary" data-keep href="' + SUB + 'subscribe" target="_blank" rel="noopener">Subscribe free<span class="sr-only"> (opens in a new tab)</span></a></div></div>' +
    '<div class="substack-feed">' +
      '<a class="substack-feed_lead" href="' + lead.href + '" target="_blank" rel="noopener">' +
        (lead.img ? '<span class="substack-feed_media"><img src="' + lead.img + '" alt="" loading="lazy" decoding="async"></span>' : '') +
        '<span class="substack-feed_body"><span class="substack-feed_tag">Newest post</span>' +
        '<span class="substack-feed_meta">' + meta(lead) + '</span>' +
        '<span class="heading-style-h3 substack-feed_title">' + esc(lead.title) + '</span>' +
        (lead.sub ? '<span class="substack-feed_sub">' + esc(lead.sub) + '</span>' : '') +
        '<span class="text-link substack-feed_read">Read on Substack<span class="sr-only"> (opens in a new tab)</span></span></span></a>' +
      '<ol class="substack-feed_list" role="list">' + posts.slice(1).map(function (p) {
        return '<li><a class="substack-feed_item" href="' + p.href + '" target="_blank" rel="noopener">' +
          '<span class="substack-feed_meta">' + meta(p) + '</span>' +
          '<span class="substack-feed_item-title">' + esc(p.title) + '</span>' +
          (p.sub ? '<span class="substack-feed_sub">' + esc(p.sub) + '</span>' : '') +
          '<span class="sr-only"> (opens Substack in a new tab)</span></a></li>';
      }).join('') + '</ol>' +
    '</div>' +
    '<p class="substack-feed_more"><a class="text-link" href="' + SUB + 'archive" target="_blank" rel="noopener">See every post in the Substack archive<span class="sr-only"> (opens in a new tab)</span></a></p>' +
    '</div></div></div>';
  anchor.parentNode.insertBefore(sec, anchor);
})();

/* Polish pass (20 Oct 2026 review; numbers refer to docs/polish-review-2026-10-20.md). */
(function () {
  'use strict';
  var main = document.querySelector('main') || document.body;

  // 21, 6. Typography: curly apostrophes everywhere, and names and credentials that never split across lines.
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode: function (n) {
      return n.parentNode.closest('script, style, code, pre, textarea, [contenteditable]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });
  var nodes = [], n;
  while ((n = walker.nextNode())) if (/['B]|CPA, MA/.test(n.nodeValue)) nodes.push(n);
  nodes.forEach(function (t) {
    var v = t.nodeValue
      .replace(/(\w)'(\w)/g, '$1\u2019$2')                 // don't, Don's
      .replace(/(\w)'(?=\s|$|[.,;:!?)])/g, '$1\u2019')       // leaders'
      .replace(/Donald B\. Rogers/g, 'Donald\u00a0B.\u00a0Rogers')
      .replace(/CPA, MA/g, 'CPA,\u00a0MA');
    if (v !== t.nodeValue) t.nodeValue = v;
  });

  // Scrollbar width, for layouts that line up with the page column from inside a narrower box (Contact hero).
  var sbw = function () { document.documentElement.style.setProperty('--sbw', (window.innerWidth - document.documentElement.clientWidth) + 'px'); };
  sbw(); window.addEventListener('resize', sbw);

  // 34. Advisor tab photos sit next to the name, so screen readers shouldn't hear it twice.
  Array.prototype.forEach.call(document.querySelectorAll('.advisors_tab-photo'), function (img) { img.alt = ''; });

  // 37. Education has no menu item of its own; it is part of what Invictus offers, so Solutions lights up.
  if (/^\/education\/?$/.test(location.pathname)) {
    Array.prototype.forEach.call(document.querySelectorAll('.navbar_link[href="/solutions"]'), function (a) { a.classList.add('is-section-current'); });
  }

  // 14. Footer logos: drop the divider once the two logos wrap onto separate lines.
  var logos = document.querySelector('.footer_logos');
  if (logos) {
    var stackCheck = function () {
      var kids = Array.prototype.filter.call(logos.children, function (c) { return !c.classList.contains('footer_logo-divider'); });
      logos.classList.toggle('is-stacked', kids.length > 1 && kids[kids.length - 1].offsetTop > kids[0].offsetTop + 4);
    };
    stackCheck(); window.addEventListener('resize', stackCheck);
  }

  // 16. Header slides uploaded at 2400px get Webflow's smaller copies (-p-500 ... -p-2000), so phones download a
  // phone-sized photo. Only the site's own asset folder has those copies.
  var SITE_ASSETS = 'cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  Array.prototype.forEach.call(main.querySelectorAll('.header-media_media img:not([srcset])'), function (img) {
    var src = img.getAttribute('src') || '';
    var m = src.indexOf(SITE_ASSETS) > -1 && src.match(/^(.*-(\d{4}))\.(jpg|jpeg|png|webp)$/);
    if (!m) return;
    // The 29 Oct launch slides were uploaded without Webflow's smaller copies (release audit RA-12): no srcset,
    // or browsers request five 403 URLs per load. Remove this once they are re-uploaded through the Designer.
    if (/book-launch-[a-z-]+-2400\.jpg$/.test(src)) return;
    var full = +m[2];
    var set = [500, 800, 1080, 1600, 2000].filter(function (w) { return w < full; })
      .map(function (w) { return m[1] + '-p-' + w + '.' + m[3] + ' ' + w + 'w'; });
    set.push(src + ' ' + full + 'w');
    img.sizes = '100vw'; img.srcset = set.join(', ');
    // A newly uploaded photo has no smaller copies until Webflow makes them: fall back to the full-size file.
    img.addEventListener('error', function () { if (img.srcset) { img.removeAttribute('srcset'); img.src = src; } }, { once: true });
  });
  // The first header slide is the page's main picture: fetch it right away.
  Array.prototype.forEach.call(document.querySelectorAll('.header-media_media'), function (box) {
    var first = box.querySelector('img');
    if (first) { first.loading = 'eager'; first.setAttribute('fetchpriority', 'high'); }
  });
})();

/* Framed graphics: article images that aren't photos (diagrams, charts, book covers, screenshots) show whole inside
   the navy title-card frame instead of being cropped to the card. Substack images are framed unless listed as a
   photo below, so a new graphic is never cropped by default; YouTube thumbnails and the site's own photos keep
   the full-bleed crop. To show a new Substack photo full-bleed, add part of its image id (from the file name). */
(function () {
  'use strict';
  var PHOTOS = ['26488443-d164', 'bcd3d13f-c5a7', '65a9e53d-93dd', '5aa524fb-3cd2'];
  Array.prototype.forEach.call(document.querySelectorAll('.insights_title-card > img.is-overlay'), function (img) {
    if (img.classList.contains('w-dyn-bind-empty')) return;
    var src = img.getAttribute('src') || '';
    try { src = decodeURIComponent(decodeURIComponent(src)); } catch (e) {}
    if (!/substack/.test(src) || /(maxres|hq|mq|sd)default/.test(src)) return;
    if (PHOTOS.some(function (id) { return src.indexOf(id) > -1; })) return;
    img.parentElement.classList.add('is-framed');
  });
})();

/* Podcast band (Media & Insights): compass watermark, a play link over the photo, and the three latest episodes,
   copied from the Insights CMS cards already on the page (newest "Video" items), so a new episode added in the CMS
   shows here automatically. */
(function () {
  'use strict';
  var band = document.querySelector('.section_podcast');
  if (!band) return;
  var CDN = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var watch = band.querySelector('a[href*="youtube.com"]');
  var href = watch ? watch.getAttribute('href') : 'https://www.youtube.com/@DonRogers13';

  var mark = document.createElement('img');
  mark.className = 'podcast_watermark'; mark.alt = ''; mark.setAttribute('aria-hidden', 'true');
  mark.src = CDN + '6ad74039901b9d5cec618f4e_watermark-mark-light.svg';
  band.insertBefore(mark, band.firstChild);

  var frame = band.querySelector('.podcast_image');
  if (frame) {
    var photo = frame.querySelector('img');
    if (photo) photo.alt = 'Don Rogers speaking into a microphone in front of the Invictus Global Advisors screen';
    var play = document.createElement('a');
    play.className = 'podcast_play'; play.href = href; play.target = '_blank'; play.rel = 'noopener';
    play.setAttribute('aria-label', 'Watch The Strategic Finance Lab on YouTube (opens in a new tab)');
    play.innerHTML = '<span class="podcast_play-circle" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l10.5-6.5z"/></svg></span>';
    frame.appendChild(play);
  }

  // Latest three episodes: the CMS video items, newest first.
  var items = Array.prototype.filter.call(document.querySelectorAll('[data-type]'), function (el) {
    return !el.hasAttribute('data-filter') && /^video$/i.test(el.getAttribute('data-type')) && el.querySelector('.insights_card') && !el.closest('.section_podcast');
  });
  var when = function (el) { var t = el.querySelector('time'); return t ? Date.parse(t.getAttribute('datetime') || t.textContent) || 0 : 0; };
  items.sort(function (a, b) { return when(b) - when(a); });
  var seen = {}, picks = [];
  items.forEach(function (el) {
    var a = el.querySelector('a[href]'), key = a ? a.getAttribute('href') : el.textContent;
    if (picks.length < 3 && !seen[key]) { seen[key] = true; picks.push(el.querySelector('.insights_card')); }
  });
  if (!picks.length) return;

  var wrap = document.createElement('div');
  wrap.className = 'podcast_episodes';
  wrap.innerHTML = '<div class="podcast_episodes-head"><h3 class="eyebrow is-on-dark">Latest episodes</h3>' +
    '<a class="text-link" href="/insights?filter=video#all-insights">All videos</a></div><div class="podcast_episodes-list" role="list"></div>';
  var list = wrap.lastChild;
  picks.forEach(function (card) {
    var copy = card.cloneNode(true);
    // The scroll-reveal script already ran: copies start visible.
    [copy].concat(Array.prototype.slice.call(copy.querySelectorAll('*'))).forEach(function (n) {
      n.removeAttribute('data-reveal'); n.removeAttribute('data-reveal-img'); n.classList.remove('is-revealed');
      n.style.removeProperty('--reveal-delay'); if (n.id) n.removeAttribute('id');
    });
    copy.querySelectorAll('img').forEach(function (img) { img.loading = 'lazy'; });
    var item = document.createElement('div'); item.setAttribute('role', 'listitem'); item.appendChild(copy);
    list.appendChild(item);
  });
  var layout = band.querySelector('.podcast_layout');
  layout.parentNode.insertBefore(wrap, layout.nextSibling);
})();

/* Rotating stats. The Home figures band and the Solutions stat box cycle through Don's figures (all taken from
   his own copy elsewhere on the site). Each change fades the label and text across and counts the number up.
   Rotation pauses on hover, keyboard focus, off screen and with the pause button, and never starts for people
   who prefer reduced motion. Screen readers get every figure in a slot as one static sentence. */
(function () {
  'use strict';
  var STATS = {
    years:    ['Experience', '25+', 'years in finance transformation'],
    sectors:  ['Regulated industries', '5', 'highly regulated industries, from insurance and banking to healthcare and private equity'],
    revenue:  ['Practice growth', '$200M+', 'EY CFO Advisory revenue, from under $20M'],
    growth:   ['Growth multiple', '10×', 'growth of the EY CFO Advisory practice Don helped build'],
    partner:  ['EY Partner', '10', 'years leading CFO Advisory and performance improvement'],
    people:   ['Talent at scale', '160+', 'consulting professionals in the EY CFO Advisory practice Don helped build'],
    firms:    ['Leadership', '4', 'global consultancies: EY, IBM, Deloitte, and RSM'],
    operator: ['Operating roles', '2', 'operating leadership roles, at Prudential Financial and AllianceBernstein'],
    model:    ['The model', '10', 'components in the Strategic Finance Operating Model™'],
    phases:   ['The method', '3', 'phases, from design and build to realized value']
  };
  var HOME = [['years', 'sectors'], ['revenue', 'growth'], ['partner', 'people'], ['firms', 'operator']];
  var SOLUTIONS = ['people', 'revenue', 'growth', 'years', 'model', 'phases'];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function countTo(el, value) {
    var m = value.match(/^(\D*)([\d.,]+)(.*)$/);
    if (!m || reduce) { el.textContent = value; return; }
    var end = parseFloat(m[2].replace(/,/g, '')), t0 = null;
    var step = function (ts) {
      if (!t0) t0 = ts;
      var k = Math.min((ts - t0) / 900, 1);
      el.textContent = m[1] + Math.round(end * (1 - Math.pow(1 - k, 3))).toLocaleString('en-US') + m[3];
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // One slot: a label, number and text that change together. Returns its "advance" function.
  function slot(root, keys) {
    var parts = { label: root.querySelector('[data-stat="label"]'), num: root.querySelector('[data-stat="num"]'), text: root.querySelector('[data-stat="text"]') };
    var sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = keys.map(function (k) { return STATS[k][1] + ' ' + STATS[k][2] + '.'; }).join(' ');
    Object.keys(parts).forEach(function (p) { if (parts[p]) parts[p].setAttribute('aria-hidden', 'true'); });
    root.appendChild(sr);
    root.classList.add('stat-slot');
    var i = 0;
    return function (delay) {
      setTimeout(function () {
        i = (i + 1) % keys.length;
        var s = STATS[keys[i]];
        root.classList.add('is-swapping');
        setTimeout(function () {
          if (parts.label) parts.label.textContent = s[0];
          if (parts.text) parts.text.textContent = s[2];
          countTo(parts.num, s[1]);
          root.classList.remove('is-swapping');
        }, 350);
      }, delay || 0);
    };
  }

  function toggleButton() {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'header-media_toggle stats-toggle'; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = '<svg class="icon-pause" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6.5" y="5" width="3.5" height="14" rx="1"/><rect x="14" y="5" width="3.5" height="14" rx="1"/></svg>' +
      '<svg class="icon-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg><span class="sr-only">Pause rotating figures</span>';
    return b;
  }

  // A group of slots on one timer. stagger: delay between neighbouring slots (a ripple, not all at once).
  function group(root, slots, opts) {
    var timer = null, paused = reduce, hold = false, onScreen = false;
    var btn = toggleButton(), label = btn.querySelector('.sr-only');
    opts.mountButton(btn);
    var bar = opts.bar || null;
    function restartBar() { if (bar) { bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; } }
    function schedule() {
      clearInterval(timer);
      var still = paused || hold || !onScreen;
      root.classList.toggle('is-held', still);
      root.classList.toggle('is-running', !paused);
      if (still) return;
      restartBar();
      timer = setInterval(function () {
        slots.forEach(function (advance, k) { advance(k * opts.stagger); });
        restartBar();
      }, opts.hold);
    }
    btn.addEventListener('click', function () {
      paused = !paused;
      btn.setAttribute('aria-pressed', String(paused));
      label.textContent = paused ? 'Play rotating figures' : 'Pause rotating figures';
      schedule();
    });
    if (reduce) { btn.setAttribute('aria-pressed', 'true'); label.textContent = 'Play rotating figures'; }
    root.addEventListener('mouseenter', function () { hold = true; schedule(); });
    root.addEventListener('mouseleave', function () { hold = false; schedule(); });
    root.addEventListener('focusin', function (e) { if (e.target !== btn) { hold = true; schedule(); } });
    root.addEventListener('focusout', function (e) { if (!root.contains(e.relatedTarget)) { hold = false; schedule(); } });
    new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; schedule(); }, { threshold: 0.4 }).observe(root);
  }

  // Home: Don's line in place of the figures (26 Oct 2026 review, B1). Each word rises in, holds, and the line
  // replays while the band is on screen. Nothing rotates, so there's no pause button; the figures (HOME above)
  // stay here for later use, and the hidden list stays in Webflow.
  // Any other band can carry its own line in Webflow as a .band_line paragraph (Solutions, 27 Oct 2026:
  // "Experience Centric Practical Solutions."); its text gets the same word-by-word treatment.
  Array.prototype.forEach.call(document.querySelectorAll('.section_stats'), function (band) {
    if (band.querySelector('.band_word')) return;
    var line = band.querySelector('.band_line');
    var figures = band.querySelector('.stats_list');
    var LINE = line ? line.textContent.replace(/\s+/g, ' ').trim() : 'Building the finance function the future demands.';
    if (!line) {
      line = document.createElement('p');
      line.className = 'band_line';
      if (figures) figures.parentNode.insertBefore(line, figures); else band.appendChild(line);
    }
    if (figures) figures.hidden = true;
    line.innerHTML = '<span class="sr-only">' + LINE + '</span><span aria-hidden="true">' + LINE.split(' ').map(function (w, k) {
      return '<span class="band_word" style="--k:' + k + '">' + w + '</span>';
    }).join(' ') + '</span>';
    if (reduce || !('IntersectionObserver' in window)) { line.classList.add('is-static'); return; }
    var replay = null;
    var play = function () { line.classList.remove('is-in'); void line.offsetWidth; line.classList.add('is-in'); };
    new IntersectionObserver(function (es) {
      clearInterval(replay);
      if (es[0].isIntersecting) { play(); replay = setInterval(play, 9000); }
    }, { threshold: 0.4 }).observe(band);
  });

  // Solutions: the stat box, rebuilt in the band's style (label, compass watermark, hairlines, progress line).
  var box = document.querySelector('.solution_stat');
  if (box) {
    var num = box.querySelector('.stats_number'), text = box.querySelector('.solution_stat-text');
    var copy = document.createElement('div'); copy.className = 'solution_stat-copy';
    var lab = document.createElement('span'); lab.className = 'stats_label'; lab.textContent = STATS.people[0];
    text.parentNode.insertBefore(copy, text); copy.appendChild(lab); copy.appendChild(text);
    num.setAttribute('data-stat', 'num'); lab.setAttribute('data-stat', 'label'); text.setAttribute('data-stat', 'text');
    box.insertAdjacentHTML('afterbegin', '<div class="band_hairline is-top" aria-hidden="true"></div><div class="band_hairline is-bottom" aria-hidden="true"></div>' +
      '<img class="band_compass" alt="" aria-hidden="true" src="https://cdn.prod.website-files.com/6ad718edf2713443b680783b/6ad74039901b9d5cec618f4e_watermark-mark-light.svg">' +
      '<span class="stats-progress" aria-hidden="true"></span>');
    box.classList.add('is-band');
    group(box, [slot(box, SOLUTIONS)], { hold: 6500, stagger: 0, bar: box.querySelector('.stats-progress'), mountButton: function (b) { box.appendChild(b); } });
  }
})();

/* SFOM spider chart (Book, "Designing the SFOM"): the list and the chart are linked. Pointing at, tapping or
   tabbing to a component lights its spoke, its current and target points and its number on the chart; pointing
   at a number on the chart lights its row in the list. A tap keeps the highlight until the next tap. The
   scroll-in build (rings, spokes, current shape, then target shape) is in figures.min.css. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  Array.prototype.forEach.call(document.querySelectorAll('.fig-diagnostic'), function (fig) {
    var svg = fig.querySelector('.fig-diagnostic_svg');
    var items = fig.querySelectorAll('.fig-diagnostic_item');
    if (!svg || !items.length) return;
    var axes = svg.querySelectorAll('.fig-diagnostic_axes line');
    var nums = svg.querySelectorAll('.fig-diagnostic_nums > g');
    var current = svg.querySelector('.fig-diagnostic_current'), target = svg.querySelector('.fig-diagnostic_target');
    var dots = svg.querySelectorAll('.fig-diagnostic_dots--current circle');

    // Target points (shown only when highlighted).
    var tg = document.createElementNS(NS, 'g');
    tg.setAttribute('class', 'fig-diagnostic_dots fig-diagnostic_dots--target');
    target.getAttribute('points').trim().split(/\s+/).forEach(function (p) {
      var xy = p.split(','), c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', xy[0]); c.setAttribute('cy', xy[1]); c.setAttribute('r', '4');
      tg.appendChild(c);
    });
    var curDots = svg.querySelector('.fig-diagnostic_dots--current');
    curDots.parentNode.insertBefore(tg, curDots.nextSibling);
    var tdots = tg.children;

    // Draw-in: each shape becomes a fill layer (fades in) and a line layer (draws point to point from 1). --t on each
    // point and number is how far round its outline it sits, so it pops as the line reaches it.
    function along(poly) {
      var pts = poly.getAttribute('points').trim().split(/\s+/).map(function (p) { return p.split(',').map(Number); });
      var acc = [0], total = 0;
      for (var k = 1; k <= pts.length; k++) {
        var a = pts[k - 1], b = pts[k % pts.length];
        total += Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (k < pts.length) acc.push(total);
      }
      return acc.map(function (d) { return d / total; });
    }
    [current, target].forEach(function (poly) {
      var fill = poly.cloneNode(false);
      fill.classList.add('fig-diagnostic_fill');
      poly.parentNode.insertBefore(fill, poly);
      poly.classList.add('fig-diagnostic_line');
      poly.setAttribute('pathLength', '1');
    });
    var tCur = along(current), tTar = along(target);
    Array.prototype.forEach.call(dots, function (d, k) { d.style.setProperty('--t', tCur[k] || 0); });
    Array.prototype.forEach.call(nums, function (g, k) { g.style.setProperty('--t', tTar[k] || 0); });
    // The target outline is dashed, so a solid line drawn in a mask reveals it.
    var maskId = 'fig-diag-mask-' + Math.random().toString(36).slice(2, 8);
    var defs = svg.querySelector('defs') || svg.insertBefore(document.createElementNS(NS, 'defs'), svg.firstChild);
    var mask = document.createElementNS(NS, 'mask');
    mask.setAttribute('id', maskId); mask.setAttribute('maskUnits', 'userSpaceOnUse');
    var vb = svg.viewBox.baseVal;
    mask.setAttribute('x', vb.x); mask.setAttribute('y', vb.y); mask.setAttribute('width', vb.width); mask.setAttribute('height', vb.height);
    var drawn = document.createElementNS(NS, 'polygon');
    drawn.setAttribute('points', target.getAttribute('points')); drawn.setAttribute('pathLength', '1');
    drawn.setAttribute('class', 'fig-diagnostic_mask-line');
    mask.appendChild(drawn); defs.appendChild(mask);
    target.setAttribute('mask', 'url(#' + maskId + ')');
    Array.prototype.forEach.call(axes, function (l) { l.setAttribute('pathLength', '1'); });
    fig.classList.add('has-motion');

    var pinned = -1;
    function light(k) {
      fig.classList.toggle('is-focusing', k > -1);
      [axes, dots, tdots, nums, items].forEach(function (list) {
        Array.prototype.forEach.call(list, function (el, i) { el.classList.toggle('is-hot', i === k); });
      });
    }
    function wire(el, k) {
      el.addEventListener('mouseenter', function () { light(k); });
      el.addEventListener('mouseleave', function () { light(pinned); });
      el.addEventListener('click', function (e) { e.stopPropagation(); pinned = pinned === k ? -1 : k; light(pinned); });
    }
    Array.prototype.forEach.call(items, function (li, k) {
      li.tabIndex = 0;
      wire(li, k);
      li.addEventListener('focus', function () { light(k); });
      li.addEventListener('blur', function () { light(pinned); });
      li.addEventListener('keydown', function (e) {
        var d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1 : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
        if (d) { e.preventDefault(); items[(k + d + items.length) % items.length].focus(); }
      });
    });
    Array.prototype.forEach.call(nums, wire);
    document.addEventListener('click', function (e) { if (pinned > -1 && !fig.contains(e.target)) { pinned = -1; light(-1); } });
  });
})();

/* Substack buttons and the newsletter panel. Every "Subscribe" button that goes to Substack becomes the same
   Substack-orange button with Substack's bookmark mark (as YouTube buttons get YouTube red). The newsletter panel
   drops the "Hosted by Substack" line for a short list of what readers get. */
(function () {
  'use strict';
  var SUBSCRIBE = 'https://donrogers13.substack.com/subscribe';
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5 4h14v2.2H5zM5 8.2h14v2.2H5zM5 12.4h14V20l-7-3.9L5 20z"/></svg>';
  var LINKEDIN = 'https://www.linkedin.com/in/don-rogers-cpa-ma-021b071/';
  var LI_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4V21H3zm6.5 0h3.8v1.6h.06c.53-1 1.84-2.06 3.78-2.06 4.04 0 4.79 2.66 4.79 6.12V21h-4v-4.95c0-1.18-.02-2.7-1.65-2.7-1.65 0-1.9 1.29-1.9 2.62V21h-4z"/></svg>';
  function linkedInButton() {
    var b = document.createElement('a');
    b.className = 'button is-linkedin'; b.href = LINKEDIN; b.target = '_blank'; b.rel = 'noopener';
    b.innerHTML = LI_ICON + '<span>Follow on LinkedIn</span><span class="sr-only">(opens LinkedIn)</span>';
    return b;
  }
  // Contact, "What happens next": the LinkedIn and Substack text links got missed, so they become buttons
  // (26 Oct 2026 review, K1). The Substack one is then dressed by the loop below.
  Array.prototype.forEach.call(document.querySelectorAll('.contact-next_link[href*="linkedin.com"]'), function (a) {
    a.parentNode.replaceChild(linkedInButton(), a);
  });
  Array.prototype.forEach.call(document.querySelectorAll('.contact-next_link[href*="substack.com"]'), function (a) {
    a.className = 'button';
  });
  // "Preview Chapter 1" becomes the same outline button as Book's hero (no arrow: buttons carry no arrow).
  Array.prototype.forEach.call(document.querySelectorAll('.contact-next_link[href*="chapter-1"]'), function (a) {
    a.className = 'button is-secondary'; a.textContent = 'Preview Chapter 1';
  });
  Array.prototype.forEach.call(document.querySelectorAll('a.button[href*="substack.com"]'), function (a) {
    if (a.classList.contains('is-substack') || a.hasAttribute('data-keep')) return;   // data-keep: the Newsletter feed's own buttons
    a.classList.add('is-substack'); a.classList.remove('is-secondary');
    a.href = SUBSCRIBE;
    a.innerHTML = ICON + '<span>Subscribe on Substack</span><span class="sr-only">(opens Substack)</span>';
    // LinkedIn is Don's primary channel: "Follow on LinkedIn" goes first wherever readers are asked to subscribe.
    if (!document.querySelector('.contact-next_list') && !(a.previousElementSibling && a.previousElementSibling.classList.contains('is-linkedin'))) {
      a.parentNode.insertBefore(linkedInButton(), a);
    }
  });

  var panel = document.querySelector('.newsletter_panel');
  if (!panel) return;
  var mark = document.createElement('img');
  mark.className = 'newsletter_watermark'; mark.alt = ''; mark.setAttribute('aria-hidden', 'true');
  mark.src = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/6ad74781bdab1c68268b7738_watermark-mark-navy.svg';
  panel.insertBefore(mark, panel.firstChild);

  var action = panel.querySelector('.newsletter_action');
  if (action) {
    Array.prototype.forEach.call(action.querySelectorAll('p'), function (p) { if (/hosted by substack/i.test(p.textContent)) p.parentNode.removeChild(p); });
    var points = document.createElement('ul');
    points.className = 'newsletter_points'; points.setAttribute('role', 'list');
    ['Free', 'Every new article', 'Unsubscribe any time'].forEach(function (t) { var li = document.createElement('li'); li.textContent = t; points.appendChild(li); });
    action.appendChild(points);
  }

})();

/* Featured alliance panel (Solutions > Technology Partnerships). Modernized NEXUS path: the five steps sit on a
   connecting line that draws itself and lights each step in turn on scroll-in. Split treatment (chosen 20 Oct
   2026): the idea on Invictus navy, the NEXUS path on a BizNuvo-style mint card (data-brand="b"). */
(function () {
  'use strict';
  var panel = document.querySelector('.solution_alliance');
  if (!panel) return;
  var nexus = panel.querySelector('.solution_nexus');
  var copy = panel.firstElementChild;

  var mark = document.createElement('img');
  mark.className = 'alliance_watermark'; mark.alt = ''; mark.setAttribute('aria-hidden', 'true');
  mark.src = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/6ad74039901b9d5cec618f4e_watermark-mark-light.svg';
  panel.insertBefore(mark, panel.firstChild);

  // "BizNuvo" in the eyebrow gets its own span so a brand treatment can colour it.
  var eyebrow = copy && copy.querySelector('.eyebrow');
  if (eyebrow) eyebrow.innerHTML = eyebrow.innerHTML.replace(/BizNuvo/, '<span class="alliance_partner">BizNuvo</span>');

  // The NEXUS card label (used by the split treatment).
  if (nexus) {
    var cap = document.createElement('p');
    cap.className = 'alliance_nexus-label';
    cap.innerHTML = '<span aria-hidden="true">The NEXUS™ path</span> <a class="alliance_partner-link" href="https://biznuvo.com/" target="_blank" rel="noopener">Run on BizNuvo<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2h6v6M10 2L3 9" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg><span class="sr-only"> (visit biznuvo.com, opens in a new tab)</span></a>';
    nexus.parentNode.insertBefore(cap, nexus);
    var wrap = document.createElement('div');
    wrap.className = 'alliance_nexus-card';
    nexus.parentNode.insertBefore(wrap, cap);
    wrap.appendChild(cap); wrap.appendChild(nexus);
    // The whole card goes to BizNuvo (the label is the keyboard and screen-reader link; this is for pointers).
    var partnerLink = cap.querySelector('a');
    wrap.classList.add('is-linked');
    wrap.addEventListener('click', function (e) {
      if (e.target.closest('a') || (window.getSelection && String(window.getSelection()))) return;
      window.open(partnerLink.href, '_blank', 'noopener');
    });

    // Scroll-in: the line draws and each step lights in turn.
    var start = function () { panel.classList.add('is-flowing'); };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
      panel.classList.add('has-flow');
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { start(); io.disconnect(); } }, { threshold: 0.35 });
      io.observe(nexus);
    }
  }

  panel.setAttribute('data-brand', 'b');
})();

/* D.R.E.A.M. framework graphic (Solutions > NextGen Athlete Strategy, 15 Dec 2026): the NEXUS treatment in
   Invictus navy and gold. The five steps sit in a card on a line that draws itself on scroll-in (across on
   desktop, down on phones) and light in turn; pointing at a step highlights its description card below. */
(function () {
  'use strict';
  var list = document.querySelector('#athlete-strategy .solution_nexus');
  if (!list) return;
  var section = list.closest('section') || document;

  var card = document.createElement('div');
  card.className = 'dream_card';
  var cap = document.createElement('p');
  cap.className = 'alliance_nexus-label';
  cap.innerHTML = '<span aria-hidden="true">The D.R.E.A.M. path</span>';
  list.parentNode.insertBefore(card, list);
  card.appendChild(cap); card.appendChild(list);

  // Each step lights its description card (same order: Discover, Review, Establish, Act, Monitor).
  var steps = list.querySelectorAll('.solution_nexus-item');
  var helps = section.querySelectorAll('.solution_help-item');
  if (steps.length === helps.length) {
    Array.prototype.forEach.call(steps, function (step, i) {
      step.addEventListener('mouseenter', function () { helps[i].classList.add('is-lit'); });
      step.addEventListener('mouseleave', function () { helps[i].classList.remove('is-lit'); });
    });
  }

  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    card.classList.add('has-flow');
    var io = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { card.classList.add('is-flowing'); io.disconnect(); }
    }, { threshold: 0.35 });
    io.observe(card);
  }
})();

/* Wheel icon fix (21 Oct 2026): the Digital, Technology & AI cloud rose past the top of its 42-unit box and was
   clipped. The figure markup lives in Webflow, so the icon is swapped here for the redrawn one (same shapes,
   slightly smaller, centred), before the draw-in below marks its lines. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.fig-wheel_icon svg path[d^="M-10 0h21a7"]'), function (p) {
    p.parentNode.innerHTML = '<path d="M-9 -1h18a6 6 0 0 0 0-12a10 10 0 0 0-17-1.5a6 6 0 0 0-1 13.5z"/><path d="M0 -1v8M-10 13.3v-6.3h20v6.3M0 7v6.3"/><circle cx="-10" cy="15.5" r="2.2"/><circle cx="0" cy="15.5" r="2.2"/><circle cx="10" cy="15.5" r="2.2"/>';
  });
})();

/* Draw-in for the wheel, phases and AI force figures (the spider chart has its own above). Every stroked line in
   the figures' icons gets pathLength="1" and .fig-draw, so figures.min.css can trace it in; --k on each card is
   its position, so its icon draws just after the card pops in. */
(function () {
  'use strict';
  var CARDS = '.fig-wheel_item, .fig-phases_phase, .fig-force_pillar';
  var SHAPES = 'path, circle, ellipse, rect, line, polyline, polygon';
  Array.prototype.forEach.call(document.querySelectorAll('.fig-wheel, .fig-phases, .fig-force'), function (fig) {
    Array.prototype.forEach.call(fig.querySelectorAll(CARDS), function (card, k) { card.style.setProperty('--k', k); });
    Array.prototype.forEach.call(fig.querySelectorAll('svg'), function (svg) {
      if (svg.closest('.fig-wheel_hub')) return;   // the hub star stays solid
      Array.prototype.forEach.call(svg.querySelectorAll(SHAPES), function (el) {
        var cs = getComputedStyle(el);
        if (cs.stroke === 'none' || parseFloat(cs.strokeWidth) === 0) { el.classList.add('fig-draw-fill'); return; }
        el.setAttribute('pathLength', '1');
        el.classList.add('fig-draw');
      });
    });
    fig.classList.add('has-draw');
  });
})();

/* Gold lines draw in, the same idea as the figures: band hairlines spread from the centre, the closing bands'
   sparkle divider opens from its middle, and the newsletter panel's top bar draws across, each when it scrolls
   into view. (The thesis tapers, endorsement bars and "How we help" bars are keyed to their own slides and cards
   in site.min.css.) */
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-drawn'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  Array.prototype.forEach.call(document.querySelectorAll('.band_hairline, .divider-sparkle, .newsletter_panel'), function (el) {
    el.classList.add('will-draw');
    io.observe(el);
  });
})();

/* Section and sub-nav icons trace themselves. The icon files are simple line drawings, so each <img> is swapped
   for the drawing itself (same classes and size); its navy lines then draw in and its gold sparkle pops when it
   comes into view, and a rotator tab's icon re-traces when that tab becomes active. */
(function () {
  'use strict';
  var imgs = document.querySelectorAll('img.subnav_icon, img.solution_icon, img.solutions-rotator_tab-icon');
  if (!imgs.length || !window.fetch || !window.DOMParser) return;
  var motion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window;
  if (motion) document.documentElement.classList.add('has-icon-draw');
  var io = motion && new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-drawn'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -6% 0px' });
  var cache = {};
  Array.prototype.forEach.call(imgs, function (img) {
    var src = img.currentSrc || img.getAttribute('src');
    if (!/\.svg(\?|$)/.test(src)) return;
    cache[src] = cache[src] || fetch(src, { mode: 'cors' }).then(function (r) { return r.ok ? r.text() : Promise.reject(); });
    cache[src].then(function (text) {
      var doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      var svg = doc.documentElement;
      if (!svg || svg.nodeName.toLowerCase() !== 'svg') return;
      Array.prototype.forEach.call(svg.querySelectorAll('style, script'), function (n) { n.parentNode.removeChild(n); });
      svg = document.importNode(svg, true);
      svg.setAttribute('class', img.className + ' icon-inline');
      svg.setAttribute('focusable', 'false');
      if (img.alt) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', img.alt); } else svg.setAttribute('aria-hidden', 'true');
      Array.prototype.forEach.call(svg.querySelectorAll('.i-p'), function (el) { el.setAttribute('pathLength', '1'); el.classList.add('icon-line'); });
      Array.prototype.forEach.call(svg.querySelectorAll('.i-a, .i-pf'), function (el) { el.classList.add('icon-fill'); });
      // Icons in a row (sub-nav links, rotator tabs) draw one after another.
      var item = img.closest('li, .solutions-rotator_tab');
      var pos = item && item.parentElement ? Array.prototype.indexOf.call(item.parentElement.children, item) : 0;
      svg.style.setProperty('--icon-delay', (Math.max(0, pos) * 0.08) + 's');
      img.parentNode.replaceChild(svg, img);
      if (io) io.observe(svg);
    }).catch(function () {});
  });
})();

/* Form panels (Contact "Send Don a note", Book "Send me Chapter 1"): the navy compass watermark in the lower right,
   as on the newsletter panel. */
(function () {
  'use strict';
  Array.prototype.forEach.call(document.querySelectorAll('.contact_form, div.chapter1_form'), function (panel) {
    if (panel.querySelector('.form_watermark')) return;
    var mark = document.createElement('img');
    mark.className = 'form_watermark'; mark.alt = ''; mark.setAttribute('aria-hidden', 'true');
    mark.src = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/6ad74781bdab1c68268b7738_watermark-mark-navy.svg';
    panel.insertBefore(mark, panel.firstChild);
  });
})();

/* Baseline evaluation fixes (21 Oct 2026; docs/eval/2026-10-20-baseline/README.md): accessibility names and states,
   Contact header alignment, letterboxed video thumbnails. */
(function () {
  'use strict';
  var each = function (sel, fn, root) { Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn); };

  // Carousel dots and arrows built as links behave as buttons (role, Space key); the active dot says so.
  each('a[data-carousel-to], a[data-carousel-prev], a[data-carousel-next], a[data-media-dot], .header-media_dots a', function (a) {
    if (!a.getAttribute('role')) a.setAttribute('role', 'button');
    a.addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); a.click(); } });
  });
  var syncDots = function () {
    each('.carousel_dot, .header-media_dot', function (d) {
      if (d.classList.contains('is-active')) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
    });
  };
  syncDots();
  if ('MutationObserver' in window) {
    each('.carousel_dots, .header-media_dots', function (g) { new MutationObserver(syncDots).observe(g, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
  }

  // Decorative images: section brand badges, card title-card logos, the book covers inside the flip button.
  each('img.brand-tag, img.insights_title-card-logo, img.insights_title-card-watermark', function (i) { i.alt = ''; });
  each('[data-book-flip] img', function (i) { i.alt = ''; });

  // Insight cards: name each link by its title; the date, tags and read time become its description.
  var n = 0;
  each('a.insights_card, a.insights-featured_card', function (a) {
    var h = a.querySelector('h2, h3, h4'); if (!h) return;
    if (!h.id) h.id = 'card-title-' + (++n);
    a.setAttribute('aria-labelledby', h.id);
    var meta = a.querySelector('.insights_meta');
    if (meta) { if (!meta.id) meta.id = 'card-meta-' + n; a.setAttribute('aria-describedby', meta.id); }
  });

  // Contact topic cards: short names, state from the start.
  each('.contact_topic', function (c) {
    var t = c.querySelector('h3, h4, strong, .contact_topic-title');
    var d = c.querySelector('p, .contact_topic-text');
    if (t) { if (!t.id) t.id = 'topic-' + (++n); c.setAttribute('aria-labelledby', t.id); }
    if (d) { if (!d.id) d.id = 'topic-d-' + (++n); c.setAttribute('aria-describedby', d.id); }
    if (!c.hasAttribute('aria-pressed')) c.setAttribute('aria-pressed', 'false');
  });

  // Figures: the labels inside diagrams are list content, not page headings (keeps the heading outline navigable).
  each('figure[class^="fig-"] h3, figure[class^="fig-"] h4, figure[class^="fig-"] h5', function (h) {
    h.setAttribute('role', 'presentation');
  });

  // About: "Credentials / Education / Experience" labels act as headings for their lists.
  each('.eyebrow', function (e) {
    if (/\/about\/?$/.test(location.pathname) && /^(credentials|education|experience)$/i.test(e.textContent.trim()) && e.closest('main') && !e.closest('h1,h2,h3,h4')) {
      e.setAttribute('role', 'heading'); e.setAttribute('aria-level', '3');
    }
  });

  // NEXUS: the big letters are decoration (the step names carry the meaning).
  each('.solution_nexus-letter', function (l) { l.setAttribute('aria-hidden', 'true'); });

  // Background videos in headers are decorative; their pause button stays.
  each('.header-media_video, .section_header-media video', function (v) { v.setAttribute('aria-hidden', 'true'); v.setAttribute('tabindex', '-1'); });

  // Podcast: the play circle over the photo repeats the "Watch on YouTube" link; keep one for keyboard and screen readers.
  each('.podcast_play', function (a) { a.setAttribute('tabindex', '-1'); a.setAttribute('aria-hidden', 'true'); });

  // New-tab links say so the same way everywhere.
  each('a[target="_blank"]', function (a) {
    var sr = a.querySelector('.sr-only');
    if (sr) { if (/opens/i.test(sr.textContent) && !/new tab/i.test(sr.textContent)) sr.textContent = ' (opens in a new tab)'; return; }
    if (a.getAttribute('aria-label')) { if (!/new tab/i.test(a.getAttribute('aria-label'))) a.setAttribute('aria-label', a.getAttribute('aria-label') + ' (opens in a new tab)'); return; }
    if (a.hasAttribute('aria-labelledby')) return;
    var s = document.createElement('span'); s.className = 'sr-only'; s.textContent = ' (opens in a new tab)'; a.appendChild(s);
  });

  // Contact header: text starts on the page column (measured, so it holds at every width).
  var panel = document.querySelector('.contact-hero_panel');
  var column = document.querySelector('main .container-large');
  if (panel && column) {
    var align = function () {
      if (window.innerWidth < 768) { panel.style.paddingLeft = ''; return; }
      panel.style.paddingLeft = '0px';
      var gap = column.getBoundingClientRect().left - panel.getBoundingClientRect().left;
      panel.style.paddingLeft = Math.max(16, Math.round(gap)) + 'px';
    };
    align(); window.addEventListener('resize', align); window.addEventListener('load', align);
  }

  // Video thumbnails with black bars baked in: measure the bars and zoom just enough to hide them.
  each('.insights_card img.image-cover.is-overlay', function (img) {
    var src = img.currentSrc || img.src || '';
    if (!/maxresdefault|hqdefault|sddefault|mqdefault/.test(src)) return;
    var run = function () {
      try {
        var w = 64, h = 36, c = document.createElement('canvas'); c.width = w; c.height = h;
        var probe = new Image(); probe.crossOrigin = 'anonymous';
        probe.onload = function () {
          var x = c.getContext('2d'); x.drawImage(probe, 0, 0, w, h);
          var d = x.getImageData(0, 0, w, h).data;
          var dark = function (row) { var s = 0; for (var i = 0; i < w; i++) { var k = (row * w + i) * 4; s += d[k] + d[k + 1] + d[k + 2]; } return s / (w * 3) < 18; };
          var darkCol = function (col) { var s = 0; for (var j = 0; j < h; j++) { var k = (j * w + col) * 4; s += d[k] + d[k + 1] + d[k + 2]; } return s / (h * 3) < 18; };
          var top = 0; while (top < h / 3 && dark(top)) top++;
          var bot = 0; while (bot < h / 3 && dark(h - 1 - bot)) bot++;
          var left = 0; while (left < w / 3 && darkCol(left)) left++;
          var right = 0; while (right < w / 3 && darkCol(w - 1 - right)) right++;
          var sy = (top + bot) > 1 ? h / (h - top - bot) : 1, sx = (left + right) > 1 ? w / (w - left - right) : 1;
          var s = Math.max(sx, sy);
          if (s > 1.02) { img.style.setProperty('--letterbox-scale', Math.min(s, 1.6).toFixed(3)); img.setAttribute('data-letterbox', ''); }
        };
        probe.src = src;
      } catch (e) {}
    };
    if (img.complete) run(); else img.addEventListener('load', run);
  });
})();

/* Event footage (21 Oct 2026; docs/media-priorities.md): silent clips from the Leadership Summit and Book Launch
   recap. A speaker who is also an endorser gets a clip in their endorsement photo frame, and the Book page gets a
   "From the launch" strip with the speakers. Clips play only while on screen (and, in the carousel, only on the
   showing slide), have their own pause button, and never play with reduced motion. */
(function () {
  'use strict';
  var A = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var CLIPS = {
    maisel: { name: 'Lawrence S. Maisel', role: 'President, DecisionVu Analytics',
      tall: A + '6ad86d680c0d98621deb1068_endorse-maisel-4x5-track.mp4', tallPoster: A + '6ad86d68a08a7f71f514369a_endorse-maisel-4x5-track-poster.jpg', wide: A + '6ad841e858340c2a6a1d758a_endorse-maisel-16x9.mp4', widePoster: A + '6ad841e958340c2a6a1d7600_endorse-maisel-16x9-poster.jpg' },
    aviles: { name: 'Alex Aviles, Esq.', role: 'Counsel, Wilson Elser Moskowitz Edelman & Dicker',
      wide: A + '6ad842146c52fd349bace0a9_endorse-aviles-16x9.mp4', widePoster: A + '6ad842148b2b5e60fff8853c_endorse-aviles-16x9-poster.jpg' },
    jaffe: { name: 'Mark Jaffe', role: 'President and CEO, Greater New York Chamber of Commerce',
      wide: A + '6ad8421440f894734335f413_endorse-jaffe-16x9.mp4', widePoster: A + '6ad84214796e62763da0747f_endorse-jaffe-16x9-poster.jpg' }
  };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia('(max-width: 767px)');
  var PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3" width="2.6" height="10" rx="1"/><rect x="9.4" y="3" width="2.6" height="10" rx="1"/></svg>';
  var PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6L13 8z"/></svg>';

  function makeVideo(src, poster) {
    var v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
    v.poster = poster; v.dataset.src = src;
    return v;
  }
  // One player: plays while `ok()` holds and the viewer hasn't paused it.
  function player(v, box, btn, ok) {
    var visible = false, userPaused = reduce;
    function sync() {
      var play = visible && !userPaused && ok();
      if (play) { if (!v.getAttribute('src')) v.src = v.dataset.src; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
      else v.pause();
      if (btn) {
        btn.setAttribute('aria-pressed', String(userPaused));
        btn.innerHTML = (userPaused ? PLAY : PAUSE) + '<span class="sr-only">' + (userPaused ? 'Play video' : 'Pause video') + '</span>';
      }
    }
    if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); userPaused = !userPaused; sync(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; sync(); }, { threshold: 0.3 }).observe(box);
    else { visible = true; sync(); }
    return sync;
  }
  function button(cls) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'clip_toggle' + (cls ? ' ' + cls : '');
    return b;
  }
  // Mackenzie's introduction plays with sound, so it needs its own rule for leaving and re-entering the screen
  // (the silent clips simply pause and resume). Called with the <video> and whether a quarter of it is in view.
  function onIntroVisibility(v, visible) {
    // Leaving the screen pauses it; coming back never restarts it, so sound only ever starts from a click.
    if (!visible && !v.paused) v.pause();
  }

  // 1. Endorsement photo frames: the speaker's clip over their photo (the photo stays as the fallback).
  Array.prototype.forEach.call(document.querySelectorAll('.endorse-carousel .insights-carousel_slide'), function (slide) {
    var key = Object.keys(CLIPS).filter(function (k) { return CLIPS[k].tall && slide.textContent.indexOf(CLIPS[k].name) > -1; })[0];
    var frame = slide.querySelector('.endorse_photo');
    if (!key || !frame) return;
    var c = CLIPS[key], wide = phone.matches;   // the frame is 4:3 on phones, portrait above
    var v = makeVideo(wide ? c.wide : c.tall, wide ? c.widePoster : c.tallPoster);
    v.className = 'endorse_video';
    var btn = button('is-on-photo');
    frame.appendChild(v); frame.appendChild(btn); frame.classList.add('has-clip');
    // Plays whenever its slide is showing (choosing the slide pauses the rotation, not the clip); its own button stops it.
    var sync = player(v, frame, btn, function () { return slide.classList.contains('is-active'); });
    if ('MutationObserver' in window) new MutationObserver(sync).observe(slide, { attributes: true, attributeFilter: ['class'] });
  });

  // 2. Book page: "From the launch", six square clips from the Leadership Summit and Book Launch in Don's order
  // (22 Oct 2026): Alex Aviles, Mark Jaffe, John Weisel (his video message), Larry Maisel, Mackenzie, then Don.
  var testimonials = document.querySelector('.endorse-carousel'); testimonials = testimonials && testimonials.closest('section');
  if (testimonials && /^\/book\/?$/.test(location.pathname)) {
    var TALKS = [
      { name: 'Alex Aviles, Esq.', role: 'Counsel, Wilson Elser Moskowitz Edelman &amp; Dicker', id: '6ada91cafb08a651f74d725a_talk-alex-1x1', poster: '6ada91caa7d0a0deb5d1e067_talk-alex-1x1-poster' },
      { name: 'Mark Jaffe', role: 'President and CEO, Greater New York Chamber of Commerce', id: '6ada91cafb26f9a71f496633_talk-mark-1x1', poster: '6ada91cafb26f9a71f49664d_talk-mark-1x1-poster' },
      { name: 'John T. Weisel', role: 'Former EY Global Consulting Leader, Financial Services · Foreword author', id: '6ada91cbf9130ce5c9621596_talk-weisel-1x1', poster: '6ada91cbf9130ce5c96215b4_talk-weisel-1x1-poster' },
      { name: 'Lawrence S. Maisel', role: 'President, DecisionVu Analytics', id: '6ada91cbf9130ce5c96215d1_talk-larry-1x1', poster: '6ada91cba7d0a0deb5d1e0f0_talk-larry-1x1-poster' },
      // The book's dedicatee, recognized at the launch (26 Oct 2026 review, J4).
      { name: 'Dedication', role: 'Recognizing Ms. Nilda I. Barone', id: '6ada91cb4ec4a6198e348902_talk-mack-1x1', poster: '6ada91cb65ff52bf6a044b09_talk-mack-1x1-poster' },
      { name: 'Donald B. Rogers, CPA, MA', role: 'Author · Founder and Managing Partner, Invictus Global Advisors', id: '6ada91cc9c300c31dfd1f0f6_talk-don-1x1', poster: '6ada91cc21012cf832855b68_talk-don-1x1-poster' }
    ];
    var sec = document.createElement('section');
    sec.className = 'section_launch';
    sec.setAttribute('aria-labelledby', 'launch-title');
    var cards = TALKS.map(function (t, k) {
      return '<li class="launch_card"><div class="launch_frame is-square" data-talk="' + k + '"></div>' +
        '<p class="launch_name">' + t.name + '</p><p class="launch_role">' + t.role + '</p></li>';
    }).join('');
    sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-medium">' +
      '<div class="launch_head"><p class="eyebrow">From the launch</p>' +
      '<h2 id="launch-title" class="heading-style-h3">Leadership Summit and Book Launch Celebration</h2></div>' +
      '<ul class="launch_grid is-six" role="list">' + cards + '</ul></div></div></div>';
    testimonials.parentNode.insertBefore(sec, testimonials.nextSibling);

    // Introduction (26 Oct 2026 review, J6): Mackenzie's "Man in Finance" video, with sound, ahead of the grid,
    // as if she introduces the evening. Unlike the silent clips it never plays by itself: the play button starts
    // it with sound and hands over to the browser's own controls.
    var intro = document.createElement('section');
    intro.className = 'section_intro';
    intro.setAttribute('aria-labelledby', 'intro-title');
    // 3 Nov 2026 (Don): the introduction text sits above the video, like the trailer's label above its player.
    intro.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-medium"><div class="intro_layout">' +
      '<div class="intro_copy"><p class="eyebrow">Introduction</p><h2 id="intro-title" class="sr-only">Introduction by Mackenzie Rogers</h2>' +
      '<blockquote class="intro_quote"><p>“Ladies and gentlemen, introducing our man in finance, the author of <em>Building the Strategic Finance Operating Model</em>, and my Dad, Mr. Don Rogers. Take it away, Dad.”</p>' +
      '<cite class="thesis_cite"><strong class="thesis_author">Mackenzie Rogers</strong>Introducing the author</cite></blockquote></div>' +
      '<div class="intro_frame"><video class="intro_video" preload="none" playsinline poster="' + A + '6adf81670d479dffc7489a9a_intro-mack-man-in-finance-16x9-poster.jpg">' +
      '<source src="' + A + '6adf816710f0c2eaaca757df_intro-mack-man-in-finance-16x9.mp4" type="video/mp4"></video>' +
      '<button type="button" class="intro_play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6L13 8z"/></svg>' +
      '<span class="sr-only">Play Mackenzie Rogers’ introduction, with sound</span></button></div>' +
      '</div></div></div></div>';
    sec.parentNode.insertBefore(intro, sec);
    var iv = intro.querySelector('video'), ib = intro.querySelector('.intro_play');
    ib.addEventListener('click', function () {
      iv.controls = true; intro.classList.add('is-playing');
      var p = iv.play(); if (p && p.catch) p.catch(function () {});
      iv.focus();
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { onIntroVisibility(iv, es[0].isIntersecting); }, { threshold: 0.25 }).observe(intro);
    }

    Array.prototype.forEach.call(sec.querySelectorAll('[data-talk]'), function (frame) {
      var t = TALKS[+frame.getAttribute('data-talk')];
      var v = makeVideo(A + t.id + '.mp4', A + t.poster + '.jpg');
      v.className = 'launch_video';
      var btn = button();
      frame.appendChild(v); frame.appendChild(btn);
      player(v, frame, btn, function () { return true; });
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { sec.classList.add('is-in'); io.disconnect(); } }, { threshold: 0.2 });
      io.observe(sec);
    } else sec.classList.add('is-in');
  }

  // 2b. "Why Invictus" proof cards (Solutions teaser and /why-invictus): a media frame above each of the four cards:
  // Don speaking (silent clip, pause button), the EY growth bars, the book, the NEXUS path. Shipped in v1.0.57,
  // lost from the source by v1.0.66 and restored 29 Oct 2026 from the v1.0.57 build.
  Array.prototype.forEach.call(document.querySelectorAll('.section_why'), function (why) {
    var items = why.querySelectorAll('.why_item');
    if (items.length !== 4 || why.classList.contains('has-media')) return;
    var fill = {
      video: function (f) {
        var v = makeVideo(A + '6ad8499cbff903cb80e71ac8_why-don-16x9.mp4', A + '6ad8499c94935c714cdf1ec5_why-don-16x9-poster.jpg');
        v.className = 'launch_video';
        var btn = button();
        f.appendChild(v); f.appendChild(btn);
        player(v, f, btn, function () { return true; });
      },
      growth: function (f) {
        f.classList.add('is-growth');
        f.innerHTML = '<div class="why_growth" aria-hidden="true"><p class="why_growth-label">EY CFO Advisory, annual revenue</p>' +
          '<div class="why_bar is-before"><span class="why_bar-fill"></span><span class="why_bar-value">&lt;$20M</span></div>' +
          '<div class="why_bar is-after"><span class="why_bar-fill"></span><span class="why_bar-value">$200M+</span></div>' +
          '<p class="why_growth-foot">Our founder was a driving force behind its strategy and growth</p></div>';
      },
      book: function (f) {
        f.classList.add('is-book');
        f.innerHTML = '<img class="why_book" src="' + A + '6ad73b492cc94c2aa8d4e850_sfom-front.jpg" alt="" loading="lazy" width="400" height="600">';
      },
      nexus: function (f) {
        f.classList.add('is-nexus');
        f.innerHTML = '<div class="why_nexus" aria-hidden="true"><span class="why_nexus-line"></span>' +
          ['N', 'E', 'X', 'U', 'S'].map(function (l) { return '<span class="why_nexus-dot">' + l + '</span>'; }).join('') +
          '<p class="why_nexus-label">Run on BizNuvo</p></div>';
      }
    };
    // W-02 (31 Oct 2026): the card order is published framework (book), operator's perspective (video), built what it
    // advises on (growth bars), design to execution (NEXUS). Each frame is chosen by the card's heading, so a later
    // reorder in Webflow can't misplace one; if the headings aren't recognisable (reworded, or two cards matching the
    // same frame) the frames follow the default order above by position.
    var ORDER = ['book', 'video', 'growth', 'nexus'];
    var KEY = [['book', /published|black box|framework/i], ['video', /operator|perspective/i],
               ['growth', /built|advises/i], ['nexus', /design|execution/i]];
    var kinds = Array.prototype.map.call(items, function (item) {
      var h = item.querySelector('h2, h3, h4, h5, h6'), t = h ? h.textContent : '';
      for (var j = 0; j < KEY.length; j++) if (KEY[j][1].test(t)) return KEY[j][0];
      return '';
    });
    var distinct = kinds.filter(function (kd, j) { return kd && kinds.indexOf(kd) === j; }).length;
    if (distinct !== 4) kinds = ORDER;
    why.classList.add('has-media');
    Array.prototype.forEach.call(items, function (item, k) {
      var frame = document.createElement('div');
      frame.className = 'launch_frame why_frame';
      item.insertBefore(frame, item.firstChild);
      fill[kinds[k]](frame);
    });
    if ('IntersectionObserver' in window) {
      var seen = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { why.classList.add('is-in'); seen.disconnect(); } }, { threshold: 0.25 });
      seen.observe(why.querySelector('.why_list') || why);
    } else why.classList.add('is-in');
  });

  // 3. Solutions: the signing photo with the Business Truth Platform banner, beside the NEXUS card (the copy runs
  // across the top; site.css lays it out).
  var alliance = document.querySelector('.solution_alliance');
  var card = alliance && alliance.querySelector('.alliance_nexus-card');
  if (card) {
    var fig = document.createElement('figure');
    fig.className = 'alliance_photo';
    fig.innerHTML = '<img src="' + A + '6ad84275a5d9c58a4c48ef4b_biznuvo-signing-1600.jpg" loading="lazy" width="1600" height="1200" ' +
      'alt="Don Rogers signs a book for a guest at a table with the BizNuvo Business Truth Platform banner">';
    alliance.insertBefore(fig, card); alliance.classList.add('has-ally-photo');
  }
})();

/* Red Carpet and Photos From the Event (3 Nov 2026, Don): two photo galleries after the speakers on the Book
   Launch tab. The photos are hosted with these site assets (dist/launch, a small and a full size each); a photo
   opens full size in a lightbox (arrow keys or the buttons move through the set, Esc closes). Lee is not in any of
   them (photo-subject rule; the developer struck two red-carpet picks on 3 Nov). Since 5 Nov (Don) each set is one
   line that pages sideways: swipe, or use the arrows, which move one screenful at a time. */
(function () {
  'use strict';
  if (!/^\/book\/?$/.test(location.pathname)) return;
  var launch = document.querySelector('.section_launch');
  if (!launch) return;
  var BASE = 'https://cdn.jsdelivr.net/gh/lainmorayrivera/invictus-site-assets@v1.0.100/dist/launch/launch-';
  var SETS = [
    { cls: 'section_redcarpet', id: 'red-carpet', eyebrow: 'Red carpet', title: 'Arrivals at the launch', tall: true, photos: [
      ['redcarpet-01', 'Two guests on the red carpet holding the book'],
      ['redcarpet-02', 'A guest on the red carpet with the book'],
      ['redcarpet-03', 'Two guests on the red carpet, one holding the book'],
      ['redcarpet-04', 'Two guests on the red carpet with the book and a gift bag'],
      ['redcarpet-05', 'Two guests on the red carpet, one holding the book'],
      ['redcarpet-06', 'A guest on the red carpet at the Invictus Global Media backdrop'],
      ['redcarpet-07', 'A guest on the red carpet at the Invictus Global Media backdrop'],
      ['redcarpet-08', 'Two guests on the red carpet, one holding the book'],
      ['redcarpet-09', 'Two guests on the red carpet with the book'],
      ['redcarpet-10', 'Two guests on the red carpet'],
      ['redcarpet-11', 'Two guests on the red carpet'],
      ['redcarpet-12', 'Two guests on the red carpet, one holding the book and a gift bag'],
      ['redcarpet-13', 'Two guests on the red carpet'],
      ['redcarpet-14', 'Two guests on the red carpet with the book'],
      ['redcarpet-15', 'A guest on the red carpet at the Invictus Global Media backdrop'],
      ['redcarpet-16', 'A guest on the red carpet at the Invictus Global Media backdrop']
    ] },
    { cls: 'section_event-photos', id: 'event-photos', eyebrow: 'Photos from the event', title: 'Leadership Summit and Book Launch Celebration, October 4, 2026', photos: [
      // 5 Nov 2026 (Don): open on the full buffet table and mix the guests through, so the set shows the whole event.
      ['event-13-buffet', 'The full buffet table at the reception'],
      ['event-15-cocktail', 'Guests talking at a cocktail table'],
      ['event-11-audience', 'A guest enjoying the program'],
      ['event-02-panel', 'The launch panel discussion'],
      ['event-19-guest', 'A guest smiling during the program'],
      ['event-14-buffet-guests', 'Guests at the buffet'],
      ['event-01-keynote', 'Don Rogers delivering the keynote'],
      ['event-20-guest', 'A guest at the banquet table'],
      ['event-07-guests-book', 'Guests at the reception with the book'],
      ['event-21-guest', 'A guest listening during the program'],
      ['event-04-signing', 'Guests in line for the book signing'],
      ['event-16-conversation', 'Two guests in conversation at a cocktail table'],
      ['event-22-guest', 'A guest listening at the banquet table'],
      ['event-10-award', 'Celebrating with the award honoree'],
      ['event-18-buffet', 'Guests serving themselves at the buffet'],
      ['event-08-reader', 'A guest reading the book on the terrace'],
      ['event-23-guests', 'Guests listening during the program'],
      ['event-03-don-book', 'Don Rogers speaking with the book in hand'],
      ['event-09-cake', 'The celebration cake printed with the book cover'],
      ['event-17-cocktail-table', 'Guests around a cocktail table'],
      ['event-12-audience', 'Guests enjoying the program'],
      ['event-24-guests', 'Guests at the banquet tables'],
      ['event-05-handing-book', 'Don Rogers handing a signed copy to a guest'],
      ['event-06-terrace', 'Guests at the terrace reception']
    ] }
  ];

  var dialog = document.createElement('dialog');
  dialog.className = 'gallery_dialog';
  dialog.setAttribute('aria-label', 'Photo');
  dialog.innerHTML = '<figure class="gallery_figure"><img class="gallery_full" alt=""><figcaption class="gallery_caption"></figcaption></figure>' +
    '<button type="button" class="gallery_nav is-prev"><span aria-hidden="true">‹</span><span class="sr-only">Previous photo</span></button>' +
    '<button type="button" class="gallery_nav is-next"><span aria-hidden="true">›</span><span class="sr-only">Next photo</span></button>' +
    '<button type="button" class="gallery_close"><span aria-hidden="true">×</span><span class="sr-only">Close</span></button>';
  document.body.appendChild(dialog);
  var full = dialog.querySelector('.gallery_full'), cap = dialog.querySelector('.gallery_caption');
  var current = null, at = 0;
  function show(n) {
    at = (n + current.length) % current.length;
    full.src = BASE + current[at][0] + '.jpg'; full.alt = current[at][1];
    cap.textContent = current[at][1] + ' (' + (at + 1) + ' of ' + current.length + ')';
  }
  dialog.querySelector('.is-prev').addEventListener('click', function () { show(at - 1); });
  dialog.querySelector('.is-next').addEventListener('click', function () { show(at + 1); });
  dialog.querySelector('.gallery_close').addEventListener('click', function () { dialog.close(); });
  dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });   // the backdrop
  dialog.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); }
  });

  // One line of photos: the arrows page by what fits on screen, and the count follows any scroll, swipe included.
  function pager(sec) {
    var track = sec.querySelector('.gallery_grid'), prev = sec.querySelector('.gallery_page.is-prev'), next = sec.querySelector('.gallery_page.is-next'), count = sec.querySelector('.gallery_count');
    var items = track.children;
    function step() { return items[1].offsetLeft - items[0].offsetLeft || track.clientWidth || 1; }
    function shown() { return Math.max(1, Math.round(track.clientWidth / step())); }
    function update() {
      var first = Math.round(track.scrollLeft / step()) + 1, last = Math.min(first + shown() - 1, items.length);
      count.textContent = (first === last ? first : first + '–' + last) + ' of ' + items.length;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
    }
    function page(dir) {
      track.scrollBy({ left: dir * shown() * step(), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    prev.addEventListener('click', function () { page(-1); });
    next.addEventListener('click', function () { page(1); });
    track.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    // The panel starts hidden (no sizes to measure yet), so measure again whenever the section comes into view.
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { if (es[0].isIntersecting) update(); }).observe(track);
    update();
  }

  var after = launch;
  SETS.forEach(function (set) {
    var sec = document.createElement('section');
    sec.className = set.cls + ' section_gallery';
    sec.id = set.id;
    sec.setAttribute('aria-labelledby', set.id + '-title');
    var items = set.photos.map(function (p, k) {
      return '<li class="gallery_item"><button type="button" class="gallery_open" data-k="' + k + '">' +
        '<img src="' + BASE + p[0] + '-sm.jpg" alt="' + p[1] + '" loading="lazy" decoding="async"></button></li>';
    }).join('');
    sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-medium">' +
      '<div class="launch_head"><p class="eyebrow">' + set.eyebrow + '</p><h2 id="' + set.id + '-title" class="heading-style-h3">' + set.title + '</h2></div>' +
      '<div class="gallery_carousel" role="group" aria-label="' + set.eyebrow + ' photos"><ul class="gallery_grid' + (set.tall ? ' is-tall' : '') + '" role="list" tabindex="0">' + items + '</ul>' +
      '<div class="gallery_controls"><p class="gallery_count" aria-live="polite"></p>' +
      '<button type="button" class="gallery_page is-prev"><span aria-hidden="true">‹</span><span class="sr-only">Previous ' + set.eyebrow.toLowerCase() + ' photos</span></button>' +
      '<button type="button" class="gallery_page is-next"><span aria-hidden="true">›</span><span class="sr-only">Next ' + set.eyebrow.toLowerCase() + ' photos</span></button></div></div></div></div></div>';
    pager(sec);
    Array.prototype.forEach.call(sec.querySelectorAll('.gallery_open'), function (b) {
      b.addEventListener('click', function () {
        current = set.photos; show(+b.getAttribute('data-k'));
        if (dialog.showModal) dialog.showModal(); else window.open(full.src, '_blank');
      });
    });
    after.insertAdjacentElement('afterend', sec);
    after = sec;
  });
})();

/* Menu bar pills (Don's notes, 22 Oct and 23 Dec 2026): "Order the Book" (gold, Amazon) and "Book Don" (to /speaking)
   sit in the bar itself, so they show at every width: after the Contact Us pill on desktop, and between the logo and
   the Menu button on phones (the links fold away there). Each has a short label for tight widths. */
(function () {
  'use strict';
  var bar = document.querySelector('.navbar_component .navbar_container');
  if (!bar || bar.querySelector('.nav-order')) return;
  var menuBtn = bar.querySelector(':scope > .navbar_menu-button');
  function pill(cls, href, label, long, short) {
    var a = document.createElement('a');
    a.className = cls; a.href = href;
    a.setAttribute('aria-label', label);
    a.innerHTML = '<span class="nav-order_long" aria-hidden="true">' + long + '</span><span class="nav-order_short" aria-hidden="true">' + short + '</span>';
    bar.insertBefore(a, menuBtn || null);
    return a;
  }
  var order = pill('nav-order', 'https://a.co/d/08g6fGrb', 'Order the Book on Amazon (opens in a new tab)', 'Order the Book', 'Order');
  order.target = '_blank'; order.rel = 'noopener';
  var don = pill('nav-order is-book-don', '/speaking', 'Book Don to speak', 'Book Don', 'Book Don');
  if (/^\/speaking\/?$/.test(location.pathname)) don.setAttribute('aria-current', 'page');
})();

/* Menu labels with a short form for the desktop bar at tight widths (the phone menu always shows them in full):
   "Speaking Engagements" -> "Speaking", "Contact Us" -> "Contact". The tail goes in .navbar_link-suffix. */
(function () {
  'use strict';
  var list = document.querySelector('.navbar_component .navbar_link-list');
  if (!list) return;
  [['a[href="/speaking"]', 'Speaking', ' Engagements'], ['a[href="/contact"]', 'Contact', ' Us']].forEach(function (r) {
    var a = list.querySelector(r[0]);
    if (!a || a.querySelector('.navbar_link-suffix')) return;
    var t = a.firstChild;
    if (!t || t.nodeType !== 3 || t.nodeValue.indexOf(r[1] + r[2]) !== 0) return;
    t.nodeValue = r[1];
    var s = document.createElement('span');
    // The link is a flex box, which drops a plain leading space: use a no-break space.
    s.className = 'navbar_link-suffix'; s.textContent = r[2].replace(' ', '\u00a0');
    a.insertBefore(s, t.nextSibling);
  });
})();

/* Sub-views (29 Oct 2026): the two longest Solutions panels show one part at a time, so Solutions reads evenly.
   - Strategy: the three entry-level offer cards pick which offer's detail shows (the cards' "Explore" links and
     #readiness-workshop style deep links do the same).
   - Knowledge Management: (retired 31 Oct 2026, S-13 and S-14) the curriculum groups got a row of pills; the twelve offerings showed six,
     with a button for the rest.
   Content is unchanged and every part stays in the page for search engines and print. */
(function () {
  'use strict';
  function each(l, fn) { Array.prototype.forEach.call(l, fn); }
  var uid = 0;

  // Generic: `items` are the views, `tabs` the controls (same order). Returns select(i, focus).
  function subviews(tabs, items, list, label) {
    var n = ++uid;
    list.setAttribute('role', 'tablist');
    if (label) list.setAttribute('aria-label', label);
    function select(i, focus) {
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-selected', on);
        items[k].hidden = !on;
      });
      if (focus) tabs[i].focus({ preventScroll: true });
      window.dispatchEvent(new Event('resize'));   // figures and carousels inside measure again
    }
    // A tab inside a list item makes that item presentational; an <article> can't be a tabpanel, so it gets a
    // wrapper (release audit RA-19).
    items = items.map(function (it) {
      if (it.tagName !== 'ARTICLE') return it;
      var w = document.createElement('div');
      w.className = 'subview';
      it.parentNode.insertBefore(w, it); w.appendChild(it);
      return w;
    });
    tabs.forEach(function (t, k) {
      if (!t.id) t.id = 'subtab-' + n + '-' + k;
      for (var up = t.parentElement; up && up !== list; up = up.parentElement) up.setAttribute('role', 'presentation');
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-controls', items[k].id || (items[k].id = 'subview-' + n + '-' + k));
      items[k].setAttribute('role', 'tabpanel');
      items[k].setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', function (e) { e.preventDefault(); select(k); });
      t.addEventListener('keydown', function (e) {
        var to = { ArrowRight: k + 1, ArrowDown: k + 1, ArrowLeft: k - 1, ArrowUp: k - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select((to + tabs.length) % tabs.length, true);
      });
    });
    select(0);
    return select;
  }

  // Strategy & Advisory: offer cards -> offer details.
  var offers = document.querySelector('.offers');
  if (offers) {
    var arts = Array.prototype.slice.call(offers.querySelectorAll(':scope > article.offer'));
    var cards = Array.prototype.slice.call(offers.querySelectorAll('.offers_overview > .offers_card'));
    if (arts.length > 1 && cards.length === arts.length) {
      var links = cards.map(function (c) { return c.querySelector('.offers_card-link'); });
      if (links.every(Boolean)) {
        offers.classList.add('has-subviews');
        links.forEach(function (a, k) {
          a.textContent = 'View details';
          // 23 Dec 2026 (review, WCAG 4.1.2): three tabs all named "View details"; the name now carries the card title.
          var t = cards[k].querySelector('.offers_card-title');
          if (t) a.setAttribute('aria-label', 'View details: ' + t.textContent.trim());
        });
        var pick = subviews(links, arts, offers.querySelector('.offers_overview'), 'Entry-level solutions');
        // The whole card is the target; the link stays the focusable tab.
        cards.forEach(function (c, k) { c.addEventListener('click', function (e) { if (!e.target.closest('a')) pick(k); }); });
        var fromHash = function () {
          var id = location.hash.slice(1), k = -1;
          arts.forEach(function (a, i) { if (a.id === id || (id && a.querySelector('#' + CSS.escape(id)))) k = i; });
          if (k > -1) pick(k);
        };
        fromHash();
        window.addEventListener('hashchange', fromHash);
      }
    }
  }

  // Knowledge Management (31 Oct 2026, S-13 and S-14): the offerings are now six cards, and the learning ladder, the
  // curriculum groups and the "Show all 12 offerings" toggle are gone from the page (their text is archived in
  // docs/review-2026-10-31/archive-km-offerings.md), so no script is needed here.
})();

/* Book trailer (29 Oct 2026; YouTube since 31 Oct, H-08/B-01): a "Watch the trailer" button in the Book hero and in
   Home's book feature opens one pop-up player (a native <dialog>: focus is trapped and Escape closes it), and the Book
   Launch tab shows the same trailer full width above Mackenzie's introduction. Both use the privacy-enhanced YouTube
   player, which loads only when the visitor presses play; closing the dialog unloads it, which stops the sound.
   #trailer opens the pop-up from a link. */
(function () {
  'use strict';
  var A = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var YT = 'hpls-vZ-sro', POSTER = A + '6ae3da23e3a8fc5d1800a444_book-trailer-poster.jpg';
  var TITLE = 'Book trailer: Building the Strategic Finance Operating Model';
  function iframe() {
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + YT + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
    f.title = TITLE;
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.className = 'trailer_video';
    return f;
  }

  // Book › Book Launch: full-width trailer above the introduction (poster first, the player on demand).
  var intro = document.querySelector('.section_intro');
  if (intro) {
    var sec = document.createElement('section');
    sec.className = 'section_trailer';
    sec.setAttribute('aria-labelledby', 'trailer-title');
    sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="padding-section-medium">' +
      '<p class="eyebrow">Book trailer</p><h2 id="trailer-title" class="sr-only">' + TITLE + '</h2>' +
      '<div class="trailer_embed"><img class="trailer_poster" src="' + POSTER + '" alt="" loading="lazy" width="1600" height="900">' +
      '<button type="button" class="intro_play trailer_play"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3.2v9.6L13 8z"/></svg>' +
      '<span class="sr-only">Play the book trailer</span></button></div></div></div></div>';
    intro.parentNode.insertBefore(sec, intro);
    var embed = sec.querySelector('.trailer_embed');
    sec.querySelector('.trailer_play').addEventListener('click', function () {
      embed.innerHTML = '';
      embed.classList.add('is-playing');
      var f = iframe(); embed.appendChild(f); f.focus();
    });
  }

  var groups = Array.prototype.filter.call(document.querySelectorAll('.section_header-media .button-group, .section_book-feature .button-group'), function (g) {
    return g.closest('.section_book-feature') || g.closest('.section_header-media').querySelector('.header-media_aside');   // Book's hero only
  });
  if (!groups.length || typeof HTMLDialogElement !== 'function') return;

  var dlg = document.createElement('dialog');
  dlg.className = 'trailer_dialog';
  dlg.setAttribute('aria-label', TITLE);
  dlg.setAttribute('aria-describedby', 'trailer-hint');   // F-14
  dlg.innerHTML = '<p id="trailer-hint" class="sr-only">Press Escape or the Close button to stop the video.</p><div class="trailer_frame"><button type="button" class="trailer_close" aria-label="Close the trailer">' +
    '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></button></div>';
  document.body.appendChild(dlg);
  var frame = dlg.querySelector('.trailer_frame'), opener = null;

  function open(from) {
    opener = from || document.activeElement;
    if (!frame.querySelector('iframe')) frame.appendChild(iframe());
    dlg.showModal();
    document.body.classList.add('is-locked');
  }
  dlg.addEventListener('close', function () {
    var f = frame.querySelector('iframe'); if (f) frame.removeChild(f);   // unloading the player stops playback
    document.body.classList.remove('is-locked');
    if (location.hash === '#trailer') { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} }
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  });
  dlg.querySelector('.trailer_close').addEventListener('click', function () { dlg.close(); });
  dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); });   // a click on the backdrop

  groups.forEach(function (g) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'button is-secondary trailer_button';
    b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 3.5v9l7-4.5z" fill="currentColor"/></svg>Watch the trailer';
    b.addEventListener('click', function () { open(b); });
    g.appendChild(b);
  });
  if (location.hash === '#trailer') open(groups[0].querySelector('.trailer_button'));
})();

/* Home › Media & Insights (29 Oct 2026): the newest press release in miniature above "Latest thought leadership" (with a link
   to every release), and a compact follow strip below it with a button per platform. The release is read from the
   Media & Insights page, so a new release shows here without editing Home. The Technology & AI slideshow that sat
   in this tab now follows Why Invictus (panel config). Runs before the panel system. */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname)) return;
  var ins = document.getElementById('insights');
  if (!ins) return;

  var press = document.createElement('section');
  press.id = 'home-press-mini';
  press.className = 'section_mini-press';
  press.setAttribute('aria-label', 'Latest press release');
  press.innerHTML = '<div class="padding-global"><div class="container-large"><div class="mini-press_slot"></div></div></div>';
  ins.parentNode.insertBefore(press, ins);

  fetch('/insights', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var sec = doc.getElementById('press-release');
    var link = sec && sec.querySelector('a[href*="/press/"]');
    if (!link) return;
    var href = link.getAttribute('href');
    var q = function (c) { var x = sec.querySelector(c); return x ? x.textContent : ''; };
    if (!window.__invictusPressFeature) return;
    press.querySelector('.mini-press_slot').appendChild(window.__invictusPressFeature({ href: href, title: q('h2'), date: q('.pressfeat_dateline'),
      summary: q('.pressfeat_summary'), event: q('.pressfeat_event'), eyebrow: 'Latest press release', tag: 'h3' }));
  }).catch(function () {});

  // Follow strip: the footer's own social links, so the URLs live in one place.
  var LABELS = { linkedin: 'Follow on LinkedIn', substack: 'Subscribe on Substack', youtube: 'Subscribe on YouTube', instagram: 'Follow on Instagram', tiktok: 'Follow on TikTok' };
  var seen = {}, links = [];
  Array.prototype.forEach.call(document.querySelectorAll('.footer_social-list a[href]'), function (a) {
    var host = (a.hostname || '').replace(/^www\./, ''), key = Object.keys(LABELS).filter(function (k) { return host.indexOf(k) > -1; })[0];
    if (!key || seen[key]) return;
    seen[key] = 1;
    var svg = a.querySelector('svg');
    links.push('<li><a class="mini-follow_btn is-' + key + '" href="' + a.getAttribute('href') + '" target="_blank" rel="noopener">' +
      (svg ? svg.outerHTML.replace(/class="[^"]*"/, 'class="mini-follow_icon"') : '') + '<span>' + LABELS[key] + '</span>' +
      '<span class="sr-only"> (opens in a new tab)</span></a></li>');
  });
  if (!links.length) return;
  var follow = document.createElement('section');
  follow.id = 'home-follow-mini';
  follow.className = 'section_mini-follow';
  follow.setAttribute('aria-labelledby', 'mini-follow-title');
  // Same panel as the Media & Insights newsletter module (Webflow's .newsletter_panel), in a shorter form.
  follow.innerHTML = '<div class="padding-global"><div class="container-large"><div class="newsletter_panel mini-follow">' +
    '<img class="newsletter_watermark" src="https://cdn.prod.website-files.com/6ad718edf2713443b680783b/6ad74781bdab1c68268b7738_watermark-mark-navy.svg" alt="" aria-hidden="true">' +
    '<div class="mini-follow_text"><p class="eyebrow">Newsletter</p><h2 id="mini-follow-title" class="heading-style-h3 mini-follow_title">Follow the latest thought leadership from Invictus Global Advisors</h2>' +
    '<p class="text-size-small is-muted mini-follow_sub">Articles, videos, and short posts on finance, operating models, and AI.</p></div>' +
    '<ul class="mini-follow_list" role="list">' + links.join('') + '</ul></div></div></div>';
  ins.parentNode.insertBefore(follow, ins.nextSibling);
})();

/* Home › Our Team (29 Oct 2026): after Don's founder feature, a card for each advisory board and team member,
   read from the Our Team page's CMS profiles (photo, role, name, title, the summary's first paragraph), each linking
   to that person's full biography (/about#advisor-<surname>). Runs before the panel system. */
(function () {
  'use strict';
  if (!/^\/(index\.html)?$/.test(location.pathname)) return;
  var teaser = document.querySelector('.section_about-teaser');
  if (!teaser) return;
  var sec = document.createElement('section');
  sec.id = 'home-team';
  sec.className = 'section_home-team';
  sec.setAttribute('aria-labelledby', 'home-team-title');
  sec.innerHTML = '<div class="padding-global"><div class="container-large"><div class="home-team">' +
    '<div class="home-team_head"><div><p class="eyebrow">Advisory board &amp; select team members</p>' +
    '<h2 id="home-team-title" class="heading-style-h3">The people behind the blueprint</h2></div>' +
    '<a class="text-link" href="/about#advisory-board">Meet selected team members</a></div>' +
    '<ul class="home-team_grid" role="list"></ul></div></div></div>';
  teaser.parentNode.insertBefore(sec, teaser.nextSibling);
  var grid = sec.querySelector('.home-team_grid');
  function esc(t) { var d = document.createElement('div'); d.textContent = (t || '').replace(/\s+/g, ' ').trim(); return d.innerHTML; }

  fetch('/about', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); }).then(function (html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var root = doc.querySelector('[data-rotator-cms]');
    if (!root) return;
    var tabs = root.querySelectorAll('[data-slot="tabs"] [role="tab"]'), panels = root.querySelectorAll('[data-slot="panels"] [role="tabpanel"]');
    var people = Array.prototype.map.call(panels, function (p, k) {
      var q = function (c) { var x = p.querySelector(c); return x && !x.classList.contains('w-dyn-bind-empty') ? x.textContent : ''; };
      var name = q('h3'), img = p.querySelector('.advisors_photo img');
      return { order: +((tabs[k] && tabs[k].getAttribute('data-order')) || k), name: name, title: q('.advisors_title'),
        role: (q('[data-advisor-roles]').split(',')[0] || '').trim(), summary: q('.advisors_summary').split(/\n\s*\n/)[0],
        photo: img && img.getAttribute('src'), alt: img && img.getAttribute('alt'),
        slug: name.split(',')[0].trim().split(/\s+/).pop().toLowerCase().replace(/[^a-z]/g, '') };
    }).filter(function (x) { return x.name; }).sort(function (a, b) { return a.order - b.order; });
    grid.innerHTML = people.map(function (x) {
      return '<li class="team-card"><a class="team-card_link" href="/about#advisor-' + x.slug + '">' +
        (x.photo ? '<span class="team-card_photo"><img src="' + x.photo + '" alt="' + esc(x.alt || x.name) + '" loading="lazy" decoding="async"></span>' : '') +
        '<span class="team-card_body">' + (x.role ? '<span class="team-card_role">' + esc(x.role) + '</span>' : '') +
        '<span class="team-card_name">' + esc(x.name) + '</span>' +
        (x.title ? '<span class="team-card_title">' + esc(x.title) + '</span>' : '') +
        (x.summary ? '<span class="team-card_summary">' + esc(x.summary) + '</span>' : '') +
        '<span class="team-card_more">Full biography</span></span></a></li>';
    }).join('');
  }).catch(function () {});
})();

/* Book: the endorsements section keeps the #endorsements anchor it had as its own tab, now inside "Book Launch". */
(function () {
  'use strict';
  if (!/^\/book\/?$/.test(location.pathname) || document.getElementById('endorsements')) return;
  Array.prototype.some.call(document.querySelectorAll('main .eyebrow'), function (e) {
    if (!/^\s*Endorsements/i.test(e.textContent)) return false;
    var s = e.closest('section'); if (s && !s.id) s.id = 'endorsements';
    return true;
  });
})();

/* Press release photos (29 Oct 2026). The CMS item carries one lead image; the event photos Don sent go with the
   release as a small grid ("Photos from the celebration") on its own page and in the Press releases panel, and the
   lead photo goes on the Latest preview card. Keyed by the release's slug; all files are already site assets. */
(function () {
  'use strict';
  var A = 'https://cdn.prod.website-files.com/6ad718edf2713443b680783b/';
  var PRESS = {
    'book-launch-celebration-building-the-strategic-finance-operating-model': {
      brand: 'Invictus Global Media',
      lead: [A + '6ad840c04abe85b4fe0c2d37_book-signing-05-2400.jpg', 'Don Rogers signing copies of Building the Strategic Finance Operating Model for guests at the book launch celebration'],
      photos: [
        [A + '6ad840bfa5d9c58a4c482dc1_book-signing-03-2400.jpg', 'Don Rogers at the book signing table with guests'],
        [A + '6ae38c4129196610328d0daf_launch-celebration-2084.jpg', 'Guests seated for the program at Harrison Meadows Country Club'],
        [A + '6ad840bfa383a2b58ff17dee_book-signing-01-2400.jpg', 'Guests lining up for signed copies of the book'],
        [A + '6ae3966a7ec3941836a3c782_launch-guests-2083.jpg', 'The room during the book launch celebration'],
        [A + '6ae38c4212c4730615b274e9_launch-celebration-2099.jpg', 'Guests talking at their table during the celebration'],
        [A + '6ae38c42d5631b4702f80eaa_launch-celebration-2098.jpg', 'Guests listening to the program']
      ]
    }
  };
  function slugOf(href) { var m = /\/press\/([^/?#]+)/.exec(href || ''); return m ? m[1] : ''; }
  // Which company issued a release: the map, else the title ("Invictus Global Media announces..."), else Advisors.
  window.__invictusPressBrand = function (slug, title) {
    if (PRESS[slug] && PRESS[slug].brand) return PRESS[slug].brand;
    return /^\s*Invictus Global Media\b/.test(title || '') ? 'Invictus Global Media' : 'Invictus Global Advisors';
  };
  function img(p, cls) {
    var i = document.createElement('img');
    i.src = p[0]; i.alt = p[1]; i.loading = 'lazy'; i.decoding = 'async'; if (cls) i.className = cls;
    return i;
  }
  window.__invictusPressLead = function (slug) { return PRESS[slug] ? PRESS[slug].lead : null; };
  // One feature card for the newest release, shared by Media & Insights (Latest) and Home (29 Oct 2026, v1.0.93):
  // a large photo, then label and date, the title, the full summary, the event line and two actions.
  // d = { href, title, date, summary, event, eyebrow, tag ('h2'|'h3'), id }
  window.__invictusPressFeature = function (d) {
    var e = function (t) { var x = document.createElement('div'); x.textContent = (t || '').replace(/\s+/g, ' ').trim(); return x.innerHTML; };
    var lead = PRESS[slugOf(d.href)] && PRESS[slugOf(d.href)].lead, tag = d.tag || 'h3';
    var a = document.createElement('article');
    a.className = 'press-feature';
    a.innerHTML = (lead ? '<a class="press-feature_media" href="' + d.href + '" tabindex="-1" aria-hidden="true"><img src="' + lead[0] + '" alt="' + e(lead[1]) + '" loading="lazy" decoding="async"></a>' : '') +
      '<div class="press-feature_body">' +
      '<p class="press-feature_eyebrow"><span>' + e(d.eyebrow || 'Press release') + '</span>' + (d.date ? '<span class="press-feature_date">' + e(d.date.replace(/\s*[—–]\s*/g, ' · ')) + '</span>' : '') + '</p>' +
      '<' + tag + (d.id ? ' id="' + d.id + '"' : '') + ' class="press-feature_title"><a href="' + d.href + '">' + e(d.title) + '</a></' + tag + '>' +
      (d.summary ? '<p class="press-feature_summary">' + e(d.summary) + '</p>' : '') +
      (d.event ? '<p class="press-feature_event"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3.5" y="5" width="17" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 9.5h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>' + e(d.event) + '</span></p>' : '') +
      '<div class="press-feature_actions"><a class="button" href="' + d.href + '">Read the press release</a>' +
      '<a class="text-link" href="/insights#press-releases">All press releases</a></div></div>';
    return a;
  };
  // A "Photos from the celebration" grid for one release, or null.
  window.__invictusPressPhotos = function (slug) {
    var r = PRESS[slug];
    if (!r || !r.photos.length) return null;
    var f = document.createElement('figure');
    f.className = 'press-photos';
    f.innerHTML = '<figcaption class="press-photos_label">Photos from the celebration</figcaption><div class="press-photos_grid"></div>';
    var g = f.querySelector('.press-photos_grid');
    r.photos.forEach(function (p) { var d = document.createElement('div'); d.className = 'press-photos_item'; d.appendChild(img(p)); g.appendChild(d); });
    return f;
  };
  // On the release's own page: the grid goes after the body.
  var page = slugOf(location.pathname), body = document.querySelector('.press_content .press_body');
  if (page && body) { var f = window.__invictusPressPhotos(page); if (f) body.insertAdjacentElement('afterend', f); }
  // The release page shows the issuing company's logo and boilerplate (site.css keys off data-press-brand).
  var content = document.querySelector('.press_content');
  if (page && content && !content.getAttribute('data-press-brand')) {
    var h1 = content.querySelector('h1');
    content.setAttribute('data-press-brand', window.__invictusPressBrand(page, h1 && h1.textContent));
  }
  // Media & Insights › Latest: the Webflow preview (heading + card) becomes the shared feature card.
  Array.prototype.forEach.call(document.querySelectorAll('.section_pressfeat'), function (sec) {
    var card = sec.querySelector('.pressfeat_card'), link = card && card.querySelector('a[href*="/press/"]');
    if (!link || sec.querySelector('.press-feature')) return;
    var h = sec.querySelector('h2'), head = sec.querySelector('.section-header');
    var q = function (c) { var x = sec.querySelector(c); return x ? x.textContent : ''; };
    var f = window.__invictusPressFeature({ href: link.getAttribute('href'), title: h && h.textContent, date: q('.pressfeat_dateline'),
      summary: q('.pressfeat_summary'), event: q('.pressfeat_event'), eyebrow: 'Latest press release', tag: 'h2', id: h && h.id });
    card.parentNode.insertBefore(f, card);
    card.parentNode.removeChild(card);
    if (head) head.parentNode.removeChild(head);
  });
})();

/* Media & Insights: a "Press releases" panel with every release in full, newest first (29 Oct 2026). The archive's
   press cards give the list and dates; each release's body is read from its own /press/ page. Runs before the
   panel system so the new section becomes a panel. */
(function () {
  'use strict';
  var list = document.querySelector('[data-insights-list]'), anchor = document.getElementById('all-insights');
  if (!list || !anchor) return;
  var seen = {}, rel = [];
  Array.prototype.forEach.call(list.querySelectorAll('a[data-type="press"]'), function (a) {
    var href = a.getAttribute('href');
    if (!href || href === '#' || seen[href]) return;
    seen[href] = 1;
    rel.push({ href: href, t: Date.parse(a.getAttribute('data-date')) || 0, title: (a.querySelector('h3, h4, [id^="card-title"]') || a).textContent.trim() });
  });
  if (!rel.length) return;
  rel.sort(function (a, b) { return b.t - a.t; });

  var sec = document.createElement('section');
  sec.id = 'press-releases';
  sec.className = 'section_press-list';
  sec.innerHTML = '<div class="padding-global"><div class="container-medium"><div class="padding-section-large">' +
    '<div class="section-header"><p class="eyebrow">Press releases</p><h2 class="heading-style-h2">Press releases</h2>' +
    '<p class="text-size-medium">Every release from Invictus Global Advisors and Invictus Global Media, newest first.</p></div><div class="press-list"></div></div></div></div>';
  anchor.parentNode.insertBefore(sec, anchor);
  var box = sec.querySelector('.press-list');

  rel.forEach(function (r) {
    var art = document.createElement('article');
    art.className = 'press-list_item';
    art.innerHTML = '<h3 class="heading-style-h3"><a class="press-list_title"></a></h3><p class="press-list_loading">Loading the full release…</p>';
    var t = art.querySelector('a'); t.href = r.href; t.textContent = r.title;
    box.appendChild(art);
    fetch(r.href, { credentials: 'same-origin' }).then(function (res) { return res.ok ? res.text() : Promise.reject(res.status); }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var c = doc.querySelector('.press_content');
      if (!c) throw new Error('no content');
      ['.press_brand-wrap', '.w-dyn-bind-empty', '.press_actions .text-link'].forEach(function (s) {
        Array.prototype.forEach.call(c.querySelectorAll(s), function (e) { e.parentNode.removeChild(e); });
      });
      Array.prototype.forEach.call(c.querySelectorAll('.press_image'), function (f) { if (!f.querySelector('img')) f.parentNode.removeChild(f); });   // no photo bound yet
      var h1 = c.querySelector('h1'), eyebrow = c.querySelector('.eyebrow');
      if (window.__invictusPressBrand) art.setAttribute('data-press-brand', window.__invictusPressBrand((/\/press\/([^/?#]+)/.exec(r.href) || [])[1], h1 && h1.textContent));
      if (h1) { t.textContent = h1.textContent.trim(); h1.parentNode.removeChild(h1); }
      if (eyebrow) eyebrow.parentNode.removeChild(eyebrow);
      art.removeChild(art.querySelector('.press-list_loading'));
      while (c.firstChild) art.appendChild(document.adoptNode(c.firstChild));
      var photos = window.__invictusPressPhotos && window.__invictusPressPhotos((/\/press\/([^/?#]+)/.exec(r.href) || [])[1]);
      var pb = art.querySelector('.press_body');
      if (photos && pb) pb.insertAdjacentElement('afterend', photos);
    }).catch(function () {
      var p = art.querySelector('.press-list_loading');
      if (p) p.innerHTML = '<a class="text-link" href="' + r.href + '">Read the full release</a>';
    });
  });
})();

/* ==========================================================================
   panels.js - one section at a time, a section switcher and nav dropdowns (Don's notes 29 Oct 2026, decisions 2 and 3)

   WHERE IT GOES (site-assets/src/script.js)
   1. Paste this whole IIFE at the VERY END of script.js, after the "Menu bar: Order the book" IIFE. It cannot go earlier:
      the Book's "Introduction" and "From the launch" sections are created by a late block ("2. Book page" inside the
      baseline-fixes IIFE) by inserting them after the endorsements section; if the endorsements were already wrapped in
      a panel, they would land inside that panel. By the end of the file every section on every page exists, so this runs
      once on the finished DOM.
      Order against the other blocks does not matter beyond that: reveals (5) watch each element with an IntersectionObserver
      (a hidden panel's blocks reveal the moment it is shown), the rotators and inline videos do the same, strips refresh on
      resize (this code fires one after every switch), and the sub-nav highlighter (6) only ever sees the visible panel, so it
      agrees with the switcher. The capture-phase click handler below sits next to the "Same-page anchor links" handler on
      document; theirs stops propagation but not immediate propagation, so both run: theirs does nothing for a hidden target
      (no scroll happens), this one opens the panel and scrolls. Clicks on a link whose target is in the panel already
      showing are left to their smooth scroll.
   2. Flash-of-everything guard (head code, Webflow > Site settings > Custom code > Head, next to the js-motion line):
        <script>(function(){var p=location.pathname.replace(/\/index(\.html)?$/,'/').replace(/\/+$/,'')||'/';
        if(/^\/(book|solutions|insights|about|contact|why-invictus)?$/.test(p)){document.documentElement.classList.add('panels-pending');
        setTimeout(function(){document.documentElement.classList.remove('panels-pending');},6000);}})();</script>
      (panels.css hides everything except the hero, stats band and CTA while html.panels-pending is set; this code removes
      the class as soon as the first panel is in place. No JS = no class = every section shows.)
   The matching CSS is panels.css (append to the END of site-assets/src/site.css).

   WHAT IT DOES
   - SITE (below) lists each page's panels once: {id, label, sections:[selectors]}. A selector is CSS, or "@Text" for the
     top-level section whose first .eyebrow starts with Text. Selectors that match nothing are skipped; sections that no
     panel claims become panels of their own (labelled from their eyebrow or h2), so content added in Webflow later never
     leaks onto the page outside the switcher. Pages not listed are detected automatically (3+ sections, not legal pages).
   - The hero, a .section_stats band right under it, the closing CTA band and the footer always show. Everything else
     in <main> is a panel: sections are wrapped in <div class="panels_panel" id="panel-ID" role="tabpanel" hidden>.
   - The switcher is the page's .section_subnav (Book, Solutions) rebuilt from the config, or a new one (other pages),
     moved to sit right under the always-visible block. Links are role=tab with roving tabindex and arrow keys.
   - Deep links: #panel-id or the id of anything inside a panel opens that panel (on load, in-page links, history).
   - Nav dropdowns: every .navbar_link-item whose page has panels gets a disclosure button and a list, built from SITE
     (for the page you are on, from its real panels). Phone menu: expandable groups.
   - Re-init after a panel opens: "invictus:panelshow" (bubbles from the panel; detail {id, panel}) and a window resize.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;
  function done() { root.classList.remove('panels-pending'); }
  var CHEVRON = '<svg viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M2 4.25 6 8l4-3.75" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>', drops = [];   // shared by the panels and the nav dropdowns; set before init() runs
  // Whatever goes wrong, never leave content hidden: undo the panels and show everything.
  try { init(); } catch (err) {
    Array.prototype.forEach.call(document.querySelectorAll('.panels_panel'), function (w) { w.hidden = false; });
    root.classList.remove('has-panels'); done();
    if (window.console && console.warn) console.warn('panels: ' + err);
  }
  function init() {
  var main = document.querySelector('main');
  if (!main || main.hasAttribute('data-panels-off')) { done(); return; }

  /* ---------- Config ---------- */
  var SITE = {
    '/': {
      aria: 'Sections of the home page',
      panels: [
        // Order set by the developer (29 Oct 2026): endorsements sit under Solutions, the Technology & AI slideshow
        // under Media & Insights, and a Why Invictus carousel comes before About.
        { id: 'the-book', label: 'The Book', sections: ['.section_book-feature', '#framework-home'] },
        { id: 'solutions', label: 'Solutions', sections: ['#solutions', '@Endorsements'] },
        // 29 Oct 2026: Media & Insights = newest press release (mini), Latest thought leadership, follow strip; the Technology &
        // AI slideshow moved under Why Invictus.
        { id: 'insights', label: 'Media & Insights', sections: ['#home-press-mini', '#insights', '#home-follow-mini'] },
        { id: 'why-invictus', label: 'Why Invictus', sections: ['#why-invictus-home', '.section_thesis'] },
        { id: 'about', label: 'Our Team', sections: ['.section_about-teaser', '#home-team'] }   // renamed 29 Oct 2026
      ]
    },
    '/book': {
      aria: 'Sections of the book page',
      panels: [
        // Mackenzie's introduction, the launch strip, then the endorsements, as one "Book Launch" block (29 Oct 2026).
        // The old #endorsements links still open it (the endorsements section keeps that id).
        // 3 Nov 2026 (Don): Red Carpet and Photos From the Event follow the speakers; reader reviews follow the endorsements.
        { id: 'book-launch', label: 'Book Launch', sections: ['.section_trailer', '.section_intro', '.section_launch', '.section_redcarpet', '.section_event-photos', '@Endorsements', '.section_reviews'] },
        { id: 'part-why', label: 'Why Transformation Now?', sections: ['#part-why'] },
        { id: 'part-design', label: 'Designing the SFOM™', sections: ['#part-design'] },
        { id: 'part-journey', label: 'SFOM™ Journey', sections: ['#part-journey'] },
        { id: 'part-lead', label: 'Leading Transformation', sections: ['#part-lead'] },
        { id: 'part-future', label: 'Future of Finance', sections: ['#part-future'] },
        { id: 'epilogue', label: 'Epilogue', sections: ['#epilogue'] }
      ],
      // Chapter 1 is not a tab (29 Oct 2026): it stays on screen under whichever panel is open, so every "Preview
      // Chapter 1" link scrolls to it. The nav dropdown still lists it.
      after: [{ id: 'chapter-1', label: 'Chapter 1', sections: ['#chapter-1'] }]
    },
    '/solutions': {
      aria: 'Solutions',
      panels: [
        // 18 Dec 2026: back to the four core tabs. The newer blocks sit inside them and the nav dropdown lists them
        // indented (subs): NextGen Athlete under Strategy, Talent Activation and Change Enablement under Talent & Workforce.
        { id: 'strategy-advisory', label: 'Advisory & Implementable Strategy', short: 'Strategy & Advisory', sections: ['#strategy-advisory'], subs: [{ id: 'athlete-strategy', label: 'NextGen Athlete D.R.E.A.M. Strategy' }] },
        { id: 'technology-partnerships', label: 'Technology Enablement & Partnerships', short: 'Technology', sections: ['#technology-partnerships'] },
        { id: 'knowledge-management', label: 'Knowledge Management & Education', short: 'Knowledge & Education', sections: ['#knowledge-management'] },
        { id: 'talent-workforce', label: 'Talent & Workforce', sections: ['#talent-workforce'], subs: [{ id: 'talent-activation', label: 'Talent Activation' }, { id: 'change-enablement', label: 'Change Enablement' }] }
      ]
    },
    '/insights': {
      aria: 'Sections of the Media & Insights page',
      panels: [
        // Order set by the developer (29 Oct 2026): Latest opens with the newest press release as a rich preview; the
        // Press releases tab carries every release in full (built above) with the launch photos.
        { id: 'latest', label: 'Latest', sections: ['#press-release', '@Latest'] },
        { id: 'newsletter', label: 'Newsletter', sections: ['#newsletter-feed'] },   // Don's latest Substack posts (built above)
        { id: 'press-releases', label: 'Press releases', sections: ['#press-releases', '#launch-gallery'] },
        { id: 'podcast', label: 'Podcast', sections: ['#podcast'] },
        { id: 'all-insights', label: 'All insights', sections: ['#all-insights'] }
      ],
      // The newsletter signup sits below whichever tab is open (29 Oct 2026). No label: not listed in the nav dropdown.
      after: [{ id: 'subscribe', sections: ['@Newsletter'] }]
    },
    '/about': {
      aria: 'Sections of the About page',
      panels: [
        { id: 'biography', label: 'Founder', sections: ['.section_bio'] },   // the page is "Our Team" (29 Oct 2026)
        { id: 'advisory-board', label: 'Advisory Board & Team', sections: ['#advisory-board'] }
      ]
    },
    '/why-invictus': {   // the page's real sections (29 Oct 2026); Don's closing statement ends the pillars panel
      aria: 'Sections of the Why Invictus page',
      panels: [
        // 29 Oct 2026: "The challenge" and "How we deliver" adapted from Don's earlier firm's deck (company renamed,
        // no results quoted, no client names until Don approves).
        { id: 'challenge', label: 'The challenge', sections: ['#challenge'] },
        { id: 'proof', label: 'The proof', sections: ['#proof'] },
        { id: 'pillars', label: 'Our approach', sections: ['#pillars', '#statement'] },
        { id: 'delivery', label: 'How we deliver', sections: ['#delivery'] },
        { id: 'values', label: 'Our values', sections: ['#values'] }
      ]
    },
    // Contact has no tabs (29 Oct 2026): "Get in touch" with the Connect buttons straight under it, one short page.
    '/contact': false
  };
  var HERO = '.section_header-media, .contact-hero, [class*="hero"]';
  var CTA = '.section_cta-billboard';
  var NO_AUTO = /^\/(privacy|terms|accessibility|cookie|404|search|thank|style)/;

  /* ---------- Small helpers ---------- */
  function each(list, fn) { Array.prototype.forEach.call(list, fn); }
  function text(el) { return ((el && el.textContent) || '').replace(/\s+/g, ' ').trim(); }
  function slug(s) { return s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'section'; }
  function norm(p) {
    p = p.replace(/\/index(\.html)?$/, '/').replace(/\.html$/, '');
    if (p.length > 1) p = p.replace(/\/+$/, '');
    return p || '/';
  }
  function dec(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }
  function hashId() { return location.hash.length > 1 ? dec(location.hash.slice(1)) : ''; }
  var reduceMq = window.matchMedia('(prefers-reduced-motion: reduce)');
  var narrowMq = window.matchMedia('(max-width: 991px)');
  var path = norm(location.pathname);

  /* ---------- Find the pieces of <main> ---------- */
  function isContent(el) {
    if (/^(SCRIPT|STYLE|TEMPLATE|LINK|NOSCRIPT)$/.test(el.tagName)) return false;
    if (el.classList.contains('section_subnav') || el.classList.contains('panels_panel')) return false;
    return !!el.querySelector('h1,h2,h3,h4,p,img,video,svg,li,form,figure,iframe') || /^SECTION$/.test(el.tagName);
  }
  var units = Array.prototype.filter.call(main.children, isContent);
  function unitOf(el) { while (el && el.parentElement !== main) el = el.parentElement; return el && units.indexOf(el) > -1 ? el : null; }

  var top = [], bottom = [];
  if (units[0] && (units[0].matches(HERO) || units[0].querySelector('h1'))) {
    top.push(units[0]);
    if (units[1] && units[1].matches('.section_stats')) top.push(units[1]);
  }
  units.forEach(function (u) { if (top.indexOf(u) < 0 && (u.matches(CTA) || u.querySelector(CTA))) bottom.push(u); });
  var candidates = units.filter(function (u) { return top.indexOf(u) < 0 && bottom.indexOf(u) < 0; });

  var cfg = SITE[path];
  // No panels here: still build the nav dropdowns (release audit RA-04).
  function navOnly() { panels = []; setupNav(); done(); }
  if (cfg === false) { navOnly(); return; }   // a page that opts out of panels
  if (!cfg) {
    var depth = path.split('/').length - 1;
    if (depth > 1 || NO_AUTO.test(path) || candidates.length < 3) { navOnly(); return; }
    cfg = { aria: 'Sections of this page', panels: [] };
  }

  function find(sel) {
    var out = [];
    if (sel.charAt(0) === '@') {
      var t = sel.slice(1).toLowerCase();
      candidates.some(function (u) {
        var e = u.querySelector('.eyebrow');
        if (e && text(e).toLowerCase().indexOf(t) === 0) { out.push(u); return true; }
        return false;
      });
      return out;
    }
    var els; try { els = main.querySelectorAll(sel); } catch (err) { return out; }
    each(els, function (el) { var u = unitOf(el); if (u && out.indexOf(u) < 0) out.push(u); });
    return out;
  }

  // cfg.after: sections that always show, below every panel (they are never wrapped).
  var after = [];
  (cfg.after || []).forEach(function (c) {
    c.sections.forEach(function (sel) { find(sel).forEach(function (u) { if (candidates.indexOf(u) > -1 && after.indexOf(u) < 0) { after.push(u); if (!u.id && c.id && !document.getElementById(c.id)) u.id = c.id; } }); });
  });
  candidates = candidates.filter(function (u) { return after.indexOf(u) < 0; });

  var panels = [], taken = [];
  cfg.panels.forEach(function (c) {
    var us = [];
    c.sections.forEach(function (sel) {
      find(sel).forEach(function (u) { if (candidates.indexOf(u) > -1 && taken.indexOf(u) < 0 && us.indexOf(u) < 0) us.push(u); });
    });
    if (!us.length) return;
    us.forEach(function (u) { taken.push(u); });
    // The config decides the order, both of the tabs and of the sections inside a tab (29 Oct 2026: Home groups
    // sections that sit apart on the page, e.g. Media & Insights with the Technology & AI slideshow below it).
    // nav/subs ride along so the dropdown on the page itself shows the full name and sub-sections (review H2).
    panels.push({ id: c.id, label: c.label, short: c.short, nav: c.nav, subs: c.subs, units: us });
  });
  candidates.forEach(function (u) {   // sections nobody claimed: a panel each
    if (taken.indexOf(u) > -1) return;
    var e = u.querySelector('.eyebrow'), h = u.querySelector('h2, h1');
    var label = text(e) || text(h) || 'More';
    if (label.length > 36) label = label.slice(0, 34).replace(/\s+\S*$/, '') + '…';
    var id = u.id || slug(label), n = 2, base = id;
    while (panels.some(function (p) { return p.id === id; }) || (document.getElementById(id) && document.getElementById(id) !== u)) id = base + '-' + n++;
    panels.push({ id: id, label: label, units: [u] });
  });
  if (panels.length < 2) { navOnly(); return; }   // configured panels keep the config order; unclaimed ones follow

  /* ---------- Build: wrappers, then the switcher ---------- */
  var byId = {};
  panels.forEach(function (p) {
    byId[p.id] = p;
    // The panel id works as a plain #anchor: the first section takes it unless something on the page already has it.
    if (!document.getElementById(p.id) && !p.units[0].id) p.units[0].id = p.id;   // never rename a section that has an id (#press-release links)
    var w = document.createElement('div');
    w.className = 'panels_panel';
    w.id = 'panel-' + p.id;
    w.setAttribute('role', 'tabpanel');
    w.setAttribute('aria-labelledby', 'tab-' + p.id);
    w.setAttribute('data-panel', p.id);
    w.hidden = true;
    p.units[0].parentNode.insertBefore(w, p.units[0]);
    p.units.forEach(function (u) { w.appendChild(u); });
    p.el = w;
  });
  // The always-visible sections follow the last panel, whatever their place in the Designer.
  var lastPanel = panels.map(function (p) { return p.el; }).sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; }).pop();
  after.slice().reverse().forEach(function (u) { lastPanel.insertAdjacentElement('afterend', u); u.classList.add('panels_after'); });

  var nav = main.querySelector(':scope > .section_subnav');
  var old = {};
  if (nav) {
    each(nav.querySelectorAll('.subnav_list > li'), function (li) {
      var a = li.querySelector('a[href^="#"]');
      if (a) old[dec(a.getAttribute('href').slice(1))] = li;
    });
  } else {
    nav = document.createElement('nav');
    nav.className = 'section_subnav';
    nav.innerHTML = '<div class="padding-global"><div class="container-large"><ul role="list" class="subnav_list"></ul></div></div>';
  }
  // The strip is a tablist (review L4): no navigation landmark around it as well, or screen readers announce both.
  nav.setAttribute('role', 'none');
  nav.removeAttribute('aria-label');
  var list = nav.querySelector('.subnav_list');
  while (list.firstChild) list.removeChild(list.firstChild);
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', cfg.aria);
  if (panels.length <= 4 && panels.some(function (q) { return q.short; })) list.classList.add('has-short');
  if (top.length) top[top.length - 1].insertAdjacentElement('afterend', nav); else main.insertBefore(nav, main.firstChild);

  panels.forEach(function (p) {
    var li = old[p.id], a;
    if (li) {   // keep the existing pill (and its icon), relabel it
      a = li.querySelector('a');
      var icon = a.querySelector('.subnav_icon');
      while (a.firstChild) a.removeChild(a.firstChild);
      if (icon) a.appendChild(icon);
      a.appendChild(document.createTextNode(p.label));
      a.classList.remove('w--current', 'is-current'); a.removeAttribute('aria-current');
    } else {
      li = document.createElement('li');
      a = document.createElement('a');
      a.className = 'subnav_link w-inline-block';
      a.textContent = p.label;
      li.appendChild(a);
    }
    li.setAttribute('role', 'presentation');
    a.setAttribute('href', '#' + p.id);
    a.setAttribute('role', 'tab');
    a.id = 'tab-' + p.id;
    a.setAttribute('aria-controls', 'panel-' + p.id);
    a.setAttribute('aria-selected', 'false');
    a.tabIndex = -1;
    a.setAttribute('data-panel-tab', p.id);
    // 23 Dec 2026 (review): on phones the Solutions tabs sit in a 2x2 grid with short names (CSS, .has-short);
    // the tab keeps its full name for screen readers.
    if (p.short) {
      var txt = a.lastChild;
      var full = document.createElement('span'), brief = document.createElement('span');
      full.className = 'subnav_label-full'; full.textContent = p.label;
      brief.className = 'subnav_label-short'; brief.textContent = p.short;
      a.replaceChild(full, txt); a.appendChild(brief);
      a.setAttribute('aria-label', p.label);
    }
    list.appendChild(li);
    p.tab = a;
  });

  // Desktop: when the pills do not fit on one line, drop their icons and tighten them (CSS, .is-tight); what still
  // does not fit scrolls sideways under the edge fade (.has-more).
  function fitStrip() {
    list.classList.remove('is-tight', 'is-wrap');
    if (list.scrollWidth > list.clientWidth + 1) list.classList.add('is-tight');
    // 15 Dec 2026 (review H2): six Solutions tabs still overflow when tight at laptop widths; from 1280 px wrap
    // them onto two centred rows (CSS, .is-wrap) so none hides off-screen.
    if (list.classList.contains('is-tight') && window.innerWidth >= 1280 && list.scrollWidth > list.clientWidth + 1) list.classList.add('is-wrap');
    // Review H2: the first centring ran before fonts and layout settled, leaving a deep-linked tab off-screen.
    if (cur) centreTab(cur.tab, false);
    updateMore();
  }
  // F-16: the right-edge fade shows only while more tabs are hidden to the right, and clears at the end of the scroll.
  function updateMore() {
    list.classList.toggle('has-more', list.scrollLeft + list.clientWidth < list.scrollWidth - 4);
  }
  list.addEventListener('scroll', updateMore, { passive: true });
  var fitTimer;
  window.addEventListener('resize', function () { clearTimeout(fitTimer); fitTimer = setTimeout(fitStrip, 60); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitStrip);
  window.addEventListener('load', fitStrip);

  /* ---------- Show one panel ---------- */
  var cur = null;
  function panelOfId(id) {
    if (!id) return null;
    if (byId[id]) return byId[id];
    var el = document.getElementById(id), w = el && el.closest && el.closest('.panels_panel');
    return w ? byId[w.getAttribute('data-panel')] : null;
  }
  function centreTab(a, smooth) {
    if (list.scrollWidth <= list.clientWidth) return;
    var lr = list.getBoundingClientRect(), ar = a.getBoundingClientRect();
    list.scrollTo({ left: list.scrollLeft + ar.left - lr.left - (lr.width - ar.width) / 2, behavior: smooth ? 'smooth' : 'auto' });
  }
  function show(p) {
    if (p === cur) return false;
    if (cur) {
      each(cur.el.querySelectorAll('video'), function (v) { if (!v.paused && !v.muted) v.pause(); });   // Mackenzie's introduction plays with sound
      cur.el.hidden = true;
    }
    p.el.hidden = false;
    cur = p;
    root.setAttribute('data-panel', p.id);
    if (!reduceMq.matches) {
      p.el.classList.remove('is-entering'); void p.el.offsetWidth; p.el.classList.add('is-entering');
      setTimeout(function () { p.el.classList.remove('is-entering'); }, 450);
    }
    panels.forEach(function (q) {
      var on = q === p;
      q.tab.setAttribute('aria-selected', String(on));
      q.tab.tabIndex = on ? 0 : -1;
      q.tab.classList.toggle('is-current', on);
    });
    centreTab(p.tab, false);
    syncDrops();
    // Everything that measured itself while hidden gets another go.
    p.el.dispatchEvent(new CustomEvent('invictus:panelshow', { bubbles: true, detail: { id: p.id, panel: p.el } }));
    window.dispatchEvent(new Event('resize'));
    requestAnimationFrame(function () { window.dispatchEvent(new Event('resize')); });
    return true;
  }
  function writeHash(id, how) {
    if (!how) return;
    try { history[how === 'push' ? 'pushState' : 'replaceState'](null, '', location.pathname + location.search + '#' + encodeURIComponent(id)); } catch (e) {}
  }
  function jump(el) {   // instant, honouring the page's scroll-padding (navbar + switcher)
    window.__invictusProgrammaticScroll = Date.now();
    var prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    el.scrollIntoView({ block: 'start' });
    root.style.scrollBehavior = prev;
  }
  function stickyTop() { return parseFloat(getComputedStyle(nav).top) || 0; }
  function stuck() { var r = nav.getBoundingClientRect(); return r.top <= stickyTop() + 1 || r.top > window.innerHeight - 40; }
  function closeMenu() {
    var m = document.getElementById('nav-menu'), b = document.querySelector('[data-nav-close]');
    if (m && b && m.classList.contains('is-open')) b.click();
  }
  // Open the panel that holds `id`, update history, and scroll. Returns false if the id is not on this page.
  function go(id, o) {
    var p = panelOfId(id);
    if (!p) return false;
    window.__invictusProgrammaticScroll = Date.now();
    var el = byId[id] ? p.el : (document.getElementById(id) || p.el);   // a panel's own id lands on the panel's top
    var changed = show(p);
    writeHash(id, o.history);
    // Focus in the navbar zeroes the page's scroll-padding (see panels.css), so hand focus to the target first; this also
    // puts a keyboard or screen-reader user at the start of what they chose.
    var ae = document.activeElement;
    if (!o.tab && ae && ae.closest && ae.closest('.navbar_component')) { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); }
    if (o.tab) { if (stuck()) jump(p.el); }
    else if (changed) jump(el);
    else el.scrollIntoView({ block: 'start', behavior: reduceMq.matches ? 'auto' : 'smooth' });
    return true;
  }

  /* ---------- Switcher: clicks and keys ---------- */
  list.addEventListener('keydown', function (e) {
    var a = e.target.closest && e.target.closest('[role="tab"]');
    if (!a) return;
    var i = panels.indexOf(byId[a.getAttribute('data-panel-tab')]), n = panels.length, to = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i - 1 + n) % n;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = n - 1;
    if (to < 0) return;
    e.preventDefault();
    panels[to].tab.focus({ preventScroll: true });
    go(panels[to].id, { history: 'replace', tab: true });
  });

  /* ---------- Nav dropdowns ---------- */
  drops = [];
  function navLabel(a) { return text(a).replace(/\s*→\s*$/, ''); }
  // Desktop dropdowns are position:fixed, placed under their item when they open. (Absolutely positioned children of the
  // sticky navbar make the browser scroll the page toward the navbar's natural position when they take keyboard focus.)
  function place(d) {
    if (narrowMq.matches) { d.ul.style.left = d.ul.style.top = ''; return; }
    var r = d.li.getBoundingClientRect(), w = d.ul.offsetWidth, left = r.left - 12;
    if (left + w > window.innerWidth - 16) left = Math.max(16, r.right + 12 - w);
    d.ul.style.left = Math.round(left) + 'px';
    d.ul.style.top = Math.round(r.bottom + 14) + 'px';
  }
  function setOpen(d, open, focusFirst) {
    d.li.classList.toggle('is-open', open);
    d.btn.setAttribute('aria-expanded', String(open));
    if (open) {
      place(d);
      if (focusFirst) { var f = d.ul.querySelector('a'); if (f) f.focus({ preventScroll: true }); }
    }
  }
  function closeDrops(except) { drops.forEach(function (d) { if (d !== except) setOpen(d, false); }); }
  function syncDrops() {
    drops.forEach(function (d) {
      each(d.ul.querySelectorAll('.navbar_drop-link'), function (a) {
        var here = d.here && cur && a.getAttribute('data-panel-link') === cur.id;
        a.classList.toggle('is-current', !!here);
        if (here) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      });
    });
  }
  function buildNav() {
    each(document.querySelectorAll('.navbar_link-item'), function (li) {
      var a = li.querySelector('a.navbar_link');
      if (!a || li.querySelector('.navbar_drop')) return;
      // "Invictus Global Solutions": the long form needs 1200 px, so the prefix hides between 992 and 1199.
      var tn = Array.prototype.filter.call(a.childNodes, function (n) { return n.nodeType === 3 && /^\s*Invictus Global\s+Solutions/.test(n.nodeValue); })[0];
      if (tn) {
        var label = document.createElement('span'), pre = document.createElement('span');   // one flex item, so the space survives
        pre.className = 'navbar_link-prefix'; pre.textContent = 'Invictus Global ';
        tn.nodeValue = tn.nodeValue.replace(/^\s*Invictus Global\s+/, '');
        a.insertBefore(label, tn); label.appendChild(pre); label.appendChild(tn);
      }
      var p = norm(a.pathname), here = p === path, items;
      // Contact is a pill-shaped call to action with two short sections: no dropdown (the chevron sat outside the pill).
      if (p === '/contact') return;
      if (here || SITE[p]) {
        items = [];
        (here ? panels : SITE[p].panels).forEach(function (q) {
          items.push({ id: q.id, label: q.nav || q.label });
          (q.subs || []).forEach(function (s) { items.push({ id: s.id, label: s.label, sub: q.id }); });
        });
      }
      if (items && SITE[p] && SITE[p].after) SITE[p].after.forEach(function (q) { if (q.label) items.push({ id: q.id, label: q.label }); });
      if (!items || !items.length) return;
      var name = navLabel(a), uid = 'navdrop-' + slug(name);
      var btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'navbar_drop-toggle';
      btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', uid);
      btn.setAttribute('aria-label', name + ' sections');
      btn.innerHTML = CHEVRON;
      var ul = document.createElement('ul');
      ul.id = uid; ul.className = 'navbar_drop'; ul.setAttribute('role', 'list');
      items.forEach(function (it) {
        var l = document.createElement('li'), k = document.createElement('a');
        k.className = 'navbar_drop-link'; k.href = (p === '/' ? '/' : p) + '#' + it.id; k.textContent = it.label;
        k.setAttribute('data-panel-link', it.sub ? it.sub + ':' + it.id : it.id);
        if (it.sub) l.className = 'navbar_drop-sub';
        l.appendChild(k); ul.appendChild(l);
      });
      li.classList.add('has-drop');
      li.appendChild(btn); li.appendChild(ul);
      var d = { li: li, btn: btn, ul: ul, here: here, timer: 0 };
      drops.push(d);

      btn.addEventListener('click', function () {
        var open = !li.classList.contains('is-open');
        if (!narrowMq.matches) closeDrops(d);
        setOpen(d, open);
      });
      // Desktop: a mouse over the item opens it, leaving closes it (with a short grace so the pointer can cross the gap).
      li.addEventListener('pointerenter', function (e) {
        if (narrowMq.matches || e.pointerType !== 'mouse') return;
        clearTimeout(d.timer); closeDrops(d); setOpen(d, true);
      });
      li.addEventListener('pointerleave', function (e) {
        if (narrowMq.matches || e.pointerType !== 'mouse') return;
        clearTimeout(d.timer);
        d.timer = setTimeout(function () { if (!li.contains(document.activeElement) || !document.activeElement.closest('.navbar_drop')) setOpen(d, false); }, 180);
      });
      // Keyboard: Down opens and enters the list; inside it the arrows, Home/End and Escape work as in a menu.
      function onKey(e) {
        if (e.key === 'ArrowDown' && !narrowMq.matches) { e.preventDefault(); closeDrops(d); setOpen(d, true, true); }
        else if (e.key === 'Escape' && li.classList.contains('is-open') && !narrowMq.matches) { e.preventDefault(); e.stopPropagation(); setOpen(d, false); btn.focus({ preventScroll: true }); }
      }
      a.addEventListener('keydown', onKey);
      btn.addEventListener('keydown', onKey);
      ul.addEventListener('keydown', function (e) {
        var links = Array.prototype.slice.call(ul.querySelectorAll('a')), i = links.indexOf(document.activeElement), to = -1;
        if (e.key === 'ArrowDown') to = (i + 1) % links.length;
        else if (e.key === 'ArrowUp') to = (i - 1 + links.length) % links.length;
        else if (e.key === 'Home') to = 0;
        else if (e.key === 'End') to = links.length - 1;
        else if (e.key === 'Escape' && !narrowMq.matches) { e.preventDefault(); e.stopPropagation(); setOpen(d, false); btn.focus({ preventScroll: true }); return; }
        if (to > -1) { e.preventDefault(); links[to].focus({ preventScroll: true }); }
      });
      li.addEventListener('focusout', function (e) {
        if (narrowMq.matches) return;
        if (!e.relatedTarget || !li.contains(e.relatedTarget)) { clearTimeout(d.timer); setOpen(d, false); }
      });
    });
  }
  setupNav();
  function setupNav() {   // also runs on pages without panels (Contact, legal, press), so the menu is the same everywhere
    buildNav();
    syncDrops();
    var onMq = function () { closeDrops(); };
    window.addEventListener('resize', function () { if (!narrowMq.matches) closeDrops(); });
    if (narrowMq.addEventListener) narrowMq.addEventListener('change', onMq); else narrowMq.addListener(onMq);
    document.addEventListener('click', function (e) { if (e.target.closest && !e.target.closest('.navbar_link-item.has-drop')) closeDrops(); });
  }

  /* ---------- Links: open a hidden panel before anything else sees the click ---------- */
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button > 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var t = e.target;
    if (!t.closest) return;
    if (!t.closest('.navbar_link-item.has-drop')) closeDrops();
    var a = t.closest('a[href]');
    if (!a) return;
    if (a.hasAttribute('data-panel-tab')) {   // a switcher tab
      e.preventDefault(); e.stopImmediatePropagation();
      go(a.getAttribute('data-panel-tab'), { history: 'replace', tab: true });
      return;
    }
    if (a.hash.length < 2 || a.host !== location.host || norm(a.pathname) !== path) return;
    var id = dec(a.hash.slice(1)), p = panelOfId(id), inNav = !!a.closest('.navbar_drop');
    if (!p || (p === cur && !inNav)) return;   // already on screen: the same-page handler below does its smooth scroll
    e.preventDefault(); e.stopImmediatePropagation();
    closeMenu();
    closeDrops();
    go(id, { history: 'push' });
  }, true);

  /* Back/forward, or a hand-edited #hash: open the panel it points at. */
  function fromHash() {
    var id = hashId(), p = id ? panelOfId(id) : panels[0];
    if (p && p !== cur) { show(p); if (id) jump(byId[id] ? p.el : (document.getElementById(id) || p.el)); }
  }
  window.addEventListener('popstate', fromHash);
  window.addEventListener('hashchange', fromHash);

  /* ---------- Start: the hash's panel, else the first ---------- */
  root.classList.add('has-panels');
  var start = panelOfId(hashId()) || panels[0];
  show(start);
  done();
  if (hashId() && panelOfId(hashId())) {
    var target = byId[hashId()] ? start.el : document.getElementById(hashId());
    jump(target || start.el);   // the panel's own id may be on no element (RA-05); the hash-load block re-anchors later
  }
  window.__invictusPanels = { show: function (id) { return go(id, { history: 'replace', tab: true }); }, panels: panels };
  }
})();

/* ---------- Solutions: the closing CTA follows the open tab (15 Dec 2026 review, M1/H3) ----------
   The page-wide billboard speaks to enterprise readers. While the athlete tab is open it asks for an introductory
   conversation instead (the source PDF's own CTA), and on every tab "Start a conversation" pre-selects that tab's
   Contact topic. Runs after the panel script, so it reads the panel already open from <html data-panel>. */
(function () {
  'use strict';
  if (!/^\/solutions\/?$/.test(location.pathname)) return;
  var band = document.querySelector('.section_cta-billboard');
  if (!band) return;
  var h = band.querySelector('h2'), p = band.querySelector('p.is-cta, .cta-billboard_content p');
  var btns = band.querySelectorAll('.button-group a');
  var main = btns[0], second = btns[1];
  if (!h || !main) return;
  var BASE = { h: h.textContent, p: p ? p.textContent : '', label: main.textContent };
  var TOPIC = {
    'strategy-advisory': 'advisory', 'technology-partnerships': 'partnerships', 'knowledge-management': 'speaking',
    'talent-workforce': 'talent', 'change-enablement': 'change', 'athlete-strategy': 'athlete'
  };
  var ATHLETE = {
    h: 'Tell us what you have in mind.',
    p: 'Start with an introductory conversation about where you are and where you want to go.',
    label: 'Request an introductory conversation'
  };
  // 23 Dec 2026 (review): since the four-tab change, NextGen Athlete and Change Enablement are sections inside a tab,
  // so the open tab alone never names them. A link to one of them (#athlete-strategy, from the nav dropdown or Home)
  // leaves its id in the hash: use it while it sits inside the open tab. Scrolling past it does not count, since
  // both are the last section of their tab and every reader passes them on the way to this band.
  function pick(tab) {
    var hid = location.hash.slice(1), el = hid && TOPIC[hid] && document.getElementById(hid);
    return el && tab && el.closest('#panel-' + tab) ? hid : tab;
  }
  function apply(tab) {
    var id = pick(tab);
    var c = id === 'athlete-strategy' ? ATHLETE : BASE;
    h.textContent = c.h;
    if (p) p.textContent = c.p;
    main.textContent = c.label;
    main.setAttribute('href', '/contact?topic=' + (TOPIC[id] || 'advisory'));
    if (second) second.hidden = id === 'athlete-strategy';
  }
  // The panel script announces the switch before it writes the new hash, so read the hash a tick later.
  document.addEventListener('invictus:panelshow', function (e) { var id = e.detail && e.detail.id; setTimeout(function () { apply(id); }, 0); });
  window.addEventListener('hashchange', function () { apply(document.documentElement.getAttribute('data-panel')); });
  // A click on the open tab, or a nav link to a sub-section of the open tab, rewrites the hash without a panel switch or a
  // hashchange event, so refresh after any click as well (a tick later, once the panel script has written the hash). On window
  // in the capture phase, because the panel script's own capture listener on document stops the click from going further.
  window.addEventListener('click', function () { setTimeout(function () { apply(document.documentElement.getAttribute('data-panel')); }, 0); }, true);
  apply(document.documentElement.getAttribute('data-panel'));
})();

/* ---------- Analytics events, cookieless (15 Dec 2026) ----------
   Same approach as the GA4 page_view in the head code: one direct hit to /g/collect per event, no gtag.js, nothing
   stored in the browser. The head code shares its per-load ids as window.__invictusGa so events join that page_view's
   session; without them this makes its own for the page. Events and parameters are listed in analytics-events.md.
     solution_tab    ep.tab_id      a Solutions tab the visitor opens (not the one open on load)
     outbound_click  ep.link_host, ep.link_url   a link to another site (Amazon, Substack, LinkedIn, BizNuvo...)
     form_submit     ep.form_name   a valid form submit (Contact, Chapter 1) */
(function () {
  'use strict';
  var TID = 'G-WGY2PC9YCF';
  var ga = window.__invictusGa;
  if (!ga) {
    var n = Math.floor(Date.now() / 1000);
    ga = window.__invictusGa = { cid: Math.floor(Math.random() * 2147483647) + '.' + n, sid: String(n), s: 1 };
  }
  function send(name, params) {
    try {
      ga.s = (ga.s || 1) + 1;
      var q = new URLSearchParams({
        v: '2', tid: TID, cid: ga.cid, sid: ga.sid, sct: '1', seg: '1', _s: String(ga.s), en: name,
        dl: location.href, dt: document.title, ul: (navigator.language || '').toLowerCase(),
        sr: screen.width + 'x' + screen.height, _p: String(Math.floor(Math.random() * 1e9))
      });
      Object.keys(params).forEach(function (k) { q.set('ep.' + k, String(params[k]).slice(0, 100)); });
      var u = 'https://www.google-analytics.com/g/collect?' + q.toString();
      if (!(navigator.sendBeacon && navigator.sendBeacon(u))) fetch(u, { method: 'POST', mode: 'no-cors', keepalive: true });
    } catch (e) {}
  }
  window.__invictusTrack = send;

  // A tab opened after load; the panel script fires this for the start panel too, before this module listens.
  if (/^\/solutions\/?$/.test(location.pathname)) {
    document.addEventListener('invictus:panelshow', function (e) {
      if (e.detail && e.detail.id) send('solution_tab', { tab_id: e.detail.id });
    });
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || !/^https?:$/.test(a.protocol) || !a.hostname || a.hostname === location.hostname) return;
    send('outbound_click', { link_host: a.hostname.replace(/^www\./, ''), link_url: a.href.split('#')[0] });
  }, true);

  document.addEventListener('submit', function (e) {
    var f = e.target;
    if (!f || f.tagName !== 'FORM' || (f.checkValidity && !f.checkValidity())) return;
    send('form_submit', { form_name: f.getAttribute('data-name') || f.getAttribute('name') || f.id || 'form' });
  }, true);
})();
