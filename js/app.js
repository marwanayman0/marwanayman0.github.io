/* ==========================================================================
   Main Portfolio Renderer (index.html)
   Loads ./data/portfolio.json (or live Studio draft when ?preview=draft)
   ========================================================================== */
(function () {
  const DRAFT_KEY = 'marxen_portfolio_draft';
  const params = new URLSearchParams(window.location.search);
  const isDraftPreview = params.get('preview') === 'draft';

  let portfolioData = null;
  let activeCategory = 'All';

  const ICON_PATHS = {
    film: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>',
    mic: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>',
    sparkles: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/></svg>',
    clapper: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"/><path d="m6.2 5.3 3.1 3.9"/><path d="m12.4 3.4 3.1 4"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/></svg>'
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add('is-visible');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toast.classList.remove('is-visible'), 2400);
  }

  function projectHref(id) {
    const suffix = isDraftPreview ? '&preview=draft' : '';
    return `./project.html?id=${encodeURIComponent(id)}${suffix}`;
  }

  function buildSlateHtml(project, indexLabel, providerLabel) {
    const accent = project.accentColor || '#2A619A';
    return `
      <div class="cinema-slate" style="background: radial-gradient(circle at 80% 18%, ${escapeHtml(accent)}55, transparent 58%), linear-gradient(160deg, #171c29 0%, #0d1018 100%);">
        <div class="slate-top">
          <span>${escapeHtml(indexLabel)}</span>
          <span>${escapeHtml(project.aspect || '9:16')}</span>
        </div>
        <div class="slate-center">
          <div class="slate-play-ring" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"/></svg>
          </div>
          <div class="slate-client">${escapeHtml(project.client || project.title)}</div>
          <div class="slate-source">${escapeHtml(providerLabel)}</div>
        </div>
        <div class="slate-bottom">
          <span>${escapeHtml(project.category || 'Edit')}</span>
          <span>${escapeHtml(project.year || '')}</span>
        </div>
      </div>
    `;
  }

  function renderThumbnailInto(container, project, indexLabel, isHeroTile = false) {
    const parsed = window.VideoUtils.parseVideoUrl(project.videoUrl);
    const customThumb = project.thumbnailUrl
      ? window.VideoUtils.resolveAssetUrl(project.thumbnailUrl, './')
      : '';
    const primaryThumb = customThumb || parsed.autoThumbnail || '';
    const fallbackThumb = (!customThumb && parsed.fallbackThumbnail) ? parsed.fallbackThumbnail : '';

    const setSlateFallback = () => {
      if (isHeroTile) {
        const accent = project.accentColor || '#2A619A';
        container.innerHTML = `
          <div class="hero-tile-slate" style="background: linear-gradient(145deg, ${escapeHtml(accent)}dd 0%, #141926 100%);">
            <span class="hero-tile-num">${escapeHtml(indexLabel)}</span>
            <span class="hero-tile-slate-title">${escapeHtml(project.client || project.title)}</span>
          </div>
        `;
      } else {
        container.innerHTML = buildSlateHtml(project, indexLabel, parsed.providerLabel);
      }
    };

    if (!primaryThumb) {
      setSlateFallback();
      return;
    }

    const img = document.createElement('img');
    img.alt = `${project.title} — ${project.client}`;
    img.loading = isHeroTile ? 'eager' : 'lazy';
    img.referrerPolicy = 'no-referrer';

    let triedFallback = false;
    img.onerror = () => {
      if (!triedFallback && fallbackThumb) {
        triedFallback = true;
        img.src = fallbackThumb;
      } else {
        setSlateFallback();
      }
    };

    img.src = primaryThumb;
    container.innerHTML = '';
    container.appendChild(img);

    if (!isHeroTile) {
      const overlay = document.createElement('div');
      overlay.className = 'partition-media-overlay';
      overlay.innerHTML = `
        <span class="partition-media-badge">${escapeHtml(project.aspect || '9:16')} · ${escapeHtml(parsed.providerLabel)}</span>
        <span class="partition-media-play" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><polygon points="7 4 20 12 7 20 7 4"/></svg>
        </span>
        <div class="partition-media-footer">
          <span>${escapeHtml(indexLabel)}</span>
          <span>ENTER PROJECT →</span>
        </div>
      `;
      container.appendChild(overlay);
    }
  }

  function startCairoClock(timezone, tzLabel) {
    const clockEl = document.getElementById('heroClock');
    if (!clockEl) return;

    const update = () => {
      try {
        const now = new Date();
        const formatted = new Intl.DateTimeFormat('en-GB', {
          timeZone: timezone || 'Africa/Cairo',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(now);
        clockEl.textContent = `CAIRO · ${formatted} ${tzLabel || 'GMT+2'}`;
      } catch {
        clockEl.textContent = `CAIRO · ${tzLabel || 'GMT+2'}`;
      }
    };
    update();
    setInterval(update, 30000);
  }

  function renderSite(data) {
    const { site, focusAreas, software, skills, projects, gallery, pricing, contact } = data;

    document.title = `${site.name}${site.alias ? ' (' + site.alias + ')' : ''} — ${site.headline}`;

    // Hero background
    const heroEl = document.getElementById('hero');
    const screenEl = document.getElementById('heroScreen');
    const bgUrl = window.VideoUtils.resolveAssetUrl(site.heroBgImage || 'assets/hero-sky.jpg', './');
    if (heroEl && bgUrl) heroEl.style.backgroundImage = `url('${bgUrl}')`;
    if (screenEl && bgUrl) screenEl.style.backgroundImage = `url('${bgUrl}')`;

    // Brand & nav
    const setText = (id, value) => {
      const el = document.getElementById(id);
      if (el && value !== undefined) el.textContent = value;
    };

    setText('navBrandName', site.name);
    const aliasEl = document.getElementById('navBrandAlias');
    if (aliasEl) {
      aliasEl.textContent = site.alias || '';
      aliasEl.hidden = !site.alias;
    }

    const tagEl = document.getElementById('availabilityTag');
    if (tagEl) tagEl.hidden = !site.available;
    setText('tagTopText', site.availabilityTagTop || 'Available');
    setText('tagBottomText', site.availabilityTagBottom || `${site.location} · ${site.timezoneLabel}`);

    setText('heroEyebrowText', `${site.headline} · ${site.location}`);
    setText('heroTitle', site.heroTitle || site.subheadline);
    setText('heroSubtitle', site.heroSubtitle || site.bio);
    setText('heroCtaText', site.heroCtaText || 'Explore Selected Work');

    // Contact links in Hero & Dock & Drawer
    const waHref = contact.whatsapp || (contact.phoneInternational ? `https://wa.me/${contact.phoneInternational.replace(/[^\d]/g, '')}` : '#contact');
    const telHref = contact.phoneInternational ? `tel:${contact.phoneInternational}` : `tel:${contact.phone || ''}`;
    const setHref = (id, url) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (url) {
        el.href = url;
        el.hidden = false;
      } else {
        el.hidden = true;
      }
    };

    setText('heroPhoneText', contact.phone ? `${contact.phone} · WhatsApp` : 'Book a Project');
    setHref('heroWhatsappCta', waHref);
    setHref('navArchiveLink', contact.drivePortfolio);
    setHref('drawerDriveLink', contact.drivePortfolio);
    setHref('drawerPhoneLink', telHref);
    setText('drawerPhoneLink', contact.phone || 'Contact');
    setHref('dockIg', contact.instagram);
    setHref('dockWa', waHref);
    setHref('dockDrive', contact.drivePortfolio);
    setHref('dockMail', contact.email ? `mailto:${contact.email}` : '');

    startCairoClock(site.timezone, site.timezoneLabel);

    // Quick-Launch Hero Tiles (up to 5 projects)
    const heroTiles = document.getElementById('heroTiles');
    if (heroTiles) {
      heroTiles.innerHTML = '';
      (projects || []).slice(0, 5).forEach((proj, idx) => {
        const indexLabel = String(idx + 1).padStart(2, '0');
        const tile = document.createElement('a');
        tile.className = 'hero-tile';
        tile.href = projectHref(proj.id);

        const thumb = document.createElement('div');
        thumb.className = 'hero-tile-thumb';
        renderThumbnailInto(thumb, proj, indexLabel, true);

        const label = document.createElement('span');
        label.className = 'hero-tile-label';
        label.textContent = proj.client || proj.title;

        tile.appendChild(thumb);
        tile.appendChild(label);
        heroTiles.appendChild(tile);
      });
    }

    // Focus Areas
    setText('focusSubtext', site.styleSummary);
    const focusGrid = document.getElementById('focusGrid');
    if (focusGrid) {
      focusGrid.innerHTML = (focusAreas || []).map((item, i) => {
        const fallbackAccents = ['#007AFF', '#36CC00', '#F99600', '#ED6038'];
        const color = item.accent || fallbackAccents[i % fallbackAccents.length];
        const iconSvg = ICON_PATHS[item.icon] || ICON_PATHS.film;
        return `
          <article class="focus-item">
            <span class="focus-badge" style="background: ${escapeHtml(color)};" aria-hidden="true">${iconSvg}</span>
            <div>
              <h3 class="focus-title">${escapeHtml(item.title)}</h3>
              <p class="focus-detail">${escapeHtml(item.detail)}</p>
            </div>
          </article>
        `;
      }).join('');
    }

    // Category Filter Bar + Project Partitions
    renderFilterBar(projects || []);
    renderPartitions(projects || []);

    // About & Portrait
    setText('aboutHeading', site.name);
    setText('aboutLocation', `${site.location} · ${site.timezoneLabel}`);
    setText('aboutAlias', site.alias || '');
    setText('aboutBio', site.bio);
    setText('aboutStyleQuote', `“${site.styleSummary}”`);

    const portraitFrame = document.getElementById('portraitFrame');
    if (portraitFrame) {
      if (site.portraitUrl) {
        const imgUrl = window.VideoUtils.resolveAssetUrl(site.portraitUrl, './');
        portraitFrame.innerHTML = `<img src="${escapeHtml(imgUrl)}" alt="${escapeHtml(site.name)}" />`;
      } else {
        const initials = (site.name || 'MA')
          .split(/\s+/)
          .map((w) => w[0])
          .slice(0, 2)
          .join('');
        portraitFrame.innerHTML = `
          <div class="portrait-placeholder">
            <span style="font-family: var(--font-mono); font-size: 11px; letter-spacing: 0.12em; opacity: 0.72;">EDITOR PROFILE</span>
            <div class="portrait-monogram">${escapeHtml(initials)}</div>
            <div style="font-size: 13.5px; opacity: 0.85;">${escapeHtml(site.name)} · ${escapeHtml(site.alias || '')}</div>
          </div>
        `;
      }
    }

    const softwareList = document.getElementById('softwareList');
    if (softwareList) {
      softwareList.innerHTML = (software || []).map((sw) => `
        <div class="software-pill">
          <span style="width: 8px; height: 8px; border-radius: 50%; background: var(--accent-sky); flex-shrink: 0;"></span>
          <span>${escapeHtml(sw)}</span>
        </div>
      `).join('');
    }

    const skillsList = document.getElementById('skillsList');
    if (skillsList) {
      skillsList.innerHTML = (skills || []).map((sk) => `<span class="skill-tag">${escapeHtml(sk)}</span>`).join('');
    }

    // Optional Stills Gallery
    const gallerySection = document.getElementById('gallerySection');
    if (gallerySection && gallery && gallery.enabled && Array.isArray(gallery.items) && gallery.items.length > 0) {
      gallerySection.hidden = false;
      setText('galleryTitle', gallery.title || 'Selected Frames & Stills');
      setText('gallerySubtitle', gallery.subtitle || '');
      const galleryGrid = document.getElementById('galleryGrid');
      galleryGrid.innerHTML = '';
      gallery.items.forEach((item) => {
        const src = window.VideoUtils.resolveAssetUrl(item.imageUrl, './');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gallery-card';
        btn.innerHTML = `
          <img src="${escapeHtml(src)}" alt="${escapeHtml(item.caption || 'Frame')}" loading="lazy" />
          ${item.caption ? `<div class="gallery-caption">${escapeHtml(item.caption)}</div>` : ''}
        `;
        btn.addEventListener('click', () => openLightbox(src, item.caption || ''));
        galleryGrid.appendChild(btn);
      });
    } else if (gallerySection) {
      gallerySection.hidden = true;
    }

    // Optional Pricing Section
    const pricingSection = document.getElementById('pricingSection');
    if (pricingSection && pricing && pricing.enabled && Array.isArray(pricing.packages) && pricing.packages.length > 0) {
      pricingSection.hidden = false;
      setText('pricingTitle', pricing.title || 'Packages & Rates');
      setText('pricingNote', pricing.note || '');
      const pricingGrid = document.getElementById('pricingGrid');
      pricingGrid.innerHTML = pricing.packages.map((pkg) => `
        <article class="pricing-card">
          <div>
            <h3 class="pricing-name">${escapeHtml(pkg.name)}</h3>
            <div class="pricing-price-row">
              <span class="pricing-price">${escapeHtml(pkg.price)}</span>
              <span class="pricing-cadence">${escapeHtml(pkg.cadence || '')}</span>
            </div>
            <p class="pricing-desc">${escapeHtml(pkg.description || '')}</p>
            <ul class="pricing-features">
              ${(pkg.features || []).map((f) => `<li>— ${escapeHtml(f)}</li>`).join('')}
            </ul>
          </div>
          <a href="${escapeHtml(waHref)}" target="_blank" rel="noopener" class="project-book-cta" style="margin-top: 26px;">
            Inquire on WhatsApp ↗
          </a>
        </article>
      `).join('');
    } else if (pricingSection) {
      pricingSection.hidden = true;
    }

    // Contact Footer
    setText('contactHeadline', contact.ctaHeadline || "Have footage ready? Let's cut it.");
    setText('contactSubtext', contact.ctaSubtext || '');
    setText('contactPhoneDisplay', contact.phone || '');
    setText('contactEmailDisplay', contact.email || '');
    setHref('callPhoneBtn', telHref);
    setHref('whatsappBtn', waHref);
    setHref('mailtoBtn', contact.email ? `mailto:${contact.email}` : '');
    setHref('footerDriveArchive', contact.drivePortfolio);
    setText('footerCopy', `© ${new Date().getFullYear()} ${site.name}${site.alias ? ' (' + site.alias + ')' : ''} · ${site.location}`);

    const socialContainer = document.getElementById('socialLinks');
    if (socialContainer) {
      const socials = [
        { label: `Instagram (${contact.instagramHandle || '@marxen.visuals'})`, url: contact.instagram },
        { label: 'LinkedIn', url: contact.linkedin },
        { label: 'YouTube', url: contact.youtube },
        { label: 'TikTok', url: contact.tiktok }
      ].filter((s) => s.url);

      socialContainer.innerHTML = socials.map((s) => `
        <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener" class="social-link">
          <span>${escapeHtml(s.label)}</span>
          <span aria-hidden="true">↗</span>
        </a>
      `).join('');
    }

    // Copy buttons
    const copyPhoneBtn = document.getElementById('copyPhoneBtn');
    if (copyPhoneBtn) {
      copyPhoneBtn.onclick = () => copyText(contact.phone || '01014820150', 'Phone number copied');
    }
    const copyEmailBtn = document.getElementById('copyEmailBtn');
    if (copyEmailBtn) {
      copyEmailBtn.onclick = () => copyText(contact.email || '', 'Email copied');
    }
  }

  function renderFilterBar(projects) {
    const filterBar = document.getElementById('filterBar');
    if (!filterBar) return;

    const categories = ['All', ...new Set(projects.map((p) => p.category).filter(Boolean))];
    filterBar.innerHTML = '';

    categories.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-pill${cat === activeCategory ? ' is-active' : ''}`;
      btn.textContent = cat;
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(cat === activeCategory));
      btn.addEventListener('click', () => {
        activeCategory = cat;
        renderFilterBar(projects);
        renderPartitions(projects);
      });
      filterBar.appendChild(btn);
    });
  }

  function renderPartitions(allProjects) {
    const list = document.getElementById('partitionsList');
    if (!list) return;

    const filtered = activeCategory === 'All'
      ? allProjects
      : allProjects.filter((p) => p.category === activeCategory);

    list.innerHTML = '';

    if (filtered.length === 0) {
      list.innerHTML = `
        <div class="container" style="padding: 64px 0; text-align: center; color: var(--ink-muted);">
          No projects in this category yet.
        </div>
      `;
      return;
    }

    const totalStr = String(allProjects.length).padStart(2, '0');

    filtered.forEach((proj) => {
      const globalIdx = allProjects.findIndex((item) => item.id === proj.id);
      const indexLabel = `${String(globalIdx + 1).padStart(2, '0')} / ${totalStr}`;
      const parsed = window.VideoUtils.parseVideoUrl(proj.videoUrl);
      const isWide = proj.aspect === '16:9';

      const partition = document.createElement('a');
      partition.className = `project-partition${isWide ? ' is-wide' : ''}`;
      partition.href = projectHref(proj.id);
      partition.setAttribute('aria-label', `Open project: ${proj.title}`);

      partition.innerHTML = `
        <div class="partition-inner">
          <div class="partition-visual">
            <div class="partition-frame">
              <div class="partition-media"></div>
            </div>
          </div>

          <div class="partition-content">
            <div class="partition-meta-row">
              <span class="partition-index">${escapeHtml(indexLabel)}</span>
              <span class="partition-category">${escapeHtml(proj.category || 'Video Edit')}</span>
              <span class="partition-format">${escapeHtml(proj.formatLabel || proj.aspect || '9:16')}</span>
              <span class="partition-year">${escapeHtml(proj.year || '')}</span>
            </div>

            <h3 class="partition-title">${escapeHtml(proj.title)}</h3>

            <div class="partition-client-row">
              <span class="partition-client-label">Client</span>
              <span class="partition-client-name">${escapeHtml(proj.client || '')}</span>
              ${proj.clientHandle ? `<span class="partition-client-handle">· ${escapeHtml(proj.clientHandle)}</span>` : ''}
            </div>

            <p class="partition-overview">${escapeHtml(proj.overview || proj.role || '')}</p>

            <div class="partition-specs">
              <div>
                <span class="spec-label">What I Did</span>
                <span class="spec-value">${escapeHtml(proj.role || '')}</span>
              </div>
              <div>
                <span class="spec-label">Deliverables & Source</span>
                <span class="spec-value">${escapeHtml(proj.deliverables || parsed.providerLabel)}</span>
              </div>
            </div>

            <div class="partition-tools">
              ${(proj.tools || []).map((t) => `<span class="tool-chip">${escapeHtml(t)}</span>`).join('')}
            </div>

            <div class="partition-cta-row">
              <span class="partition-enter-link">
                <span>Enter Project & Watch</span>
                <span class="partition-enter-arrow" aria-hidden="true">→</span>
              </span>
            </div>
          </div>
        </div>
      `;

      const mediaContainer = partition.querySelector('.partition-media');
      renderThumbnailInto(mediaContainer, proj, String(globalIdx + 1).padStart(2, '0'), false);

      list.appendChild(partition);
    });
  }

  function copyText(text, successMsg) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => showToast(successMsg)).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      showToast(successMsg);
    } catch {
      showToast('Could not copy automatically');
    }
    document.body.removeChild(ta);
  }

  // Lightbox controls
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');

  function openLightbox(src, caption) {
    if (!lightbox) return;
    lightboxImg.src = src;
    lightboxCaption.textContent = caption;
    lightbox.classList.add('is-open');
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    lightboxImg.src = '';
  }

  document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });

  // Mobile drawer controls
  const mobileDrawer = document.getElementById('mobileDrawer');
  document.getElementById('openMobileDrawer')?.addEventListener('click', () => {
    mobileDrawer?.classList.add('is-open');
    mobileDrawer?.setAttribute('aria-hidden', 'false');
  });
  const closeDrawer = () => {
    mobileDrawer?.classList.remove('is-open');
    mobileDrawer?.setAttribute('aria-hidden', 'true');
  };
  document.getElementById('closeMobileDrawer')?.addEventListener('click', closeDrawer);
  mobileDrawer?.querySelectorAll('.drawer-link').forEach((link) => link.addEventListener('click', closeDrawer));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
      closeDrawer();
    }
    // Discreet owner shortcut: Ctrl+Shift+E (or Cmd+Shift+E) opens private Studio Admin
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
      e.preventDefault();
      window.location.href = './admin/';
    }
  });

  // Discreet mobile & desktop trigger: 5 quick taps on the footer copyright text
  (function setupSecretAdminTrigger() {
    const footerCopy = document.getElementById('footerCopy');
    if (!footerCopy) return;
    let tapCount = 0;
    let tapTimer = null;
    footerCopy.addEventListener('click', () => {
      tapCount += 1;
      clearTimeout(tapTimer);
      if (tapCount >= 5) {
        tapCount = 0;
        window.location.href = './admin/';
        return;
      }
      tapTimer = setTimeout(() => { tapCount = 0; }, 2200);
    });
  })();

  // Boot: Load data (Draft preview or live portfolio.json)
  async function init() {
    if (isDraftPreview) {
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      if (rawDraft) {
        try {
          portfolioData = JSON.parse(rawDraft);
          const banner = document.getElementById('draftBanner');
          if (banner) banner.hidden = false;
          renderSite(portfolioData);
          return;
        } catch (err) {
          console.warn('Invalid draft in localStorage, falling back to portfolio.json', err);
        }
      }
    }

    try {
      const res = await fetch('./data/portfolio.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      portfolioData = await res.json();
      renderSite(portfolioData);
    } catch (err) {
      console.error('Failed to load portfolio.json:', err);
      showToast('Open via a local server or GitHub Pages to load live data.');
    }
  }

  init();
})();
