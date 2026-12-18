/* ==========================================================================
   Individual Project Detail Page (project.html)
   Cut+Run Single-Detail Architecture × Corrra Typography
   ========================================================================== */
(function () {
  const DRAFT_KEY = 'marxen_portfolio_draft';
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('id');
  const isDraftPreview = params.get('preview') === 'draft';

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

  function homeHref(hash = '') {
    const q = isDraftPreview ? '?preview=draft' : '';
    return `./${q}${hash}`;
  }

  // Cut+Run sticky topbar color transition on scroll
  const topbar = document.getElementById('projectTopbar');
  window.addEventListener('scroll', () => {
    if (!topbar) return;
    topbar.classList.toggle('is-scrolled', window.scrollY > 90);
  }, { passive: true });

  function buildVideoPlayer(shell, project) {
    const parsed = window.VideoUtils.parseVideoUrl(project.videoUrl);
    const isWide = project.aspect === '16:9';

    shell.className = `video-shell ${isWide ? 'is-wide' : 'is-vertical'}`;
    if (parsed.provider === 'instagram') shell.classList.add('is-instagram');
    if (parsed.provider === 'facebook') shell.classList.add('is-facebook');

    if (parsed.isDirect) {
      const videoSrc = window.VideoUtils.resolveAssetUrl(parsed.embedUrl, './');
      const posterAttr = project.thumbnailUrl
        ? `poster="${escapeHtml(window.VideoUtils.resolveAssetUrl(project.thumbnailUrl, './'))}"`
        : '';
      shell.innerHTML = `
        <video controls playsinline preload="metadata" ${posterAttr}>
          <source src="${escapeHtml(videoSrc)}" />
          Your browser does not support inline video playback.
        </video>
      `;
    } else if (parsed.embedUrl && parsed.provider !== 'external') {
      shell.innerHTML = `
        <iframe
          src="${escapeHtml(parsed.embedUrl)}"
          title="${escapeHtml(project.title)}"
          allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
          allowfullscreen
          loading="eager"
        ></iframe>
      `;
    } else {
      shell.innerHTML = `
        <div class="cinema-slate" style="min-height: 460px;">
          <div class="slate-top"><span>EXTERNAL VIDEO</span><span>${escapeHtml(project.aspect || '9:16')}</span></div>
          <div class="slate-center">
            <div class="slate-client">${escapeHtml(project.title)}</div>
            <p style="margin: 12px auto 20px; max-width: 300px; font-size: 14px; opacity: 0.78;">
              This video opens directly on its hosting platform.
            </p>
            <a href="${escapeHtml(parsed.originalUrl || '#')}" target="_blank" rel="noopener" class="theater-source-btn">
              Watch Video ↗
            </a>
          </div>
          <div class="slate-bottom"><span>${escapeHtml(project.client || '')}</span><span>${escapeHtml(project.year || '')}</span></div>
        </div>
      `;
    }

    return parsed;
  }

  function renderNextMedia(container, nextProj, nextIndexLabel) {
    const parsed = window.VideoUtils.parseVideoUrl(nextProj.videoUrl);
    const customThumb = nextProj.thumbnailUrl
      ? window.VideoUtils.resolveAssetUrl(nextProj.thumbnailUrl, './')
      : '';
    const primaryThumb = customThumb || parsed.autoThumbnail || '';
    const fallbackThumb = (!customThumb && parsed.fallbackThumbnail) ? parsed.fallbackThumbnail : '';

    const setSlate = () => {
      const accent = nextProj.accentColor || '#2A619A';
      container.innerHTML = `
        <div class="cinema-slate" style="min-height: 260px; background: radial-gradient(circle at 75% 25%, ${escapeHtml(accent)}55, transparent 58%), linear-gradient(155deg, #171c29 0%, #0d1018 100%);">
          <div class="slate-top"><span>${escapeHtml(nextIndexLabel)}</span><span>${escapeHtml(nextProj.aspect || '9:16')}</span></div>
          <div class="slate-center">
            <div class="slate-client">${escapeHtml(nextProj.client || nextProj.title)}</div>
            <div class="slate-source">${escapeHtml(parsed.providerLabel)}</div>
          </div>
          <div class="slate-bottom"><span>${escapeHtml(nextProj.category || '')}</span><span>${escapeHtml(nextProj.year || '')}</span></div>
        </div>
      `;
    };

    if (!primaryThumb) {
      setSlate();
      return;
    }

    const img = document.createElement('img');
    img.alt = nextProj.title;
    img.referrerPolicy = 'no-referrer';
    let triedFallback = false;
    img.onerror = () => {
      if (!triedFallback && fallbackThumb) {
        triedFallback = true;
        img.src = fallbackThumb;
      } else {
        setSlate();
      }
    };
    img.src = primaryThumb;
    container.innerHTML = '';
    container.appendChild(img);
  }

  function renderProjectPage(data) {
    const projects = data.projects || [];
    if (projects.length === 0) {
      document.getElementById('projectTitle').textContent = 'No projects found';
      return;
    }

    let currentIdx = projects.findIndex((p) => p.id === projectId);
    if (currentIdx === -1) currentIdx = 0;

    const project = projects[currentIdx];
    const nextIdx = (currentIdx + 1) % projects.length;
    const prevIdx = (currentIdx - 1 + projects.length) % projects.length;
    const nextProject = projects[nextIdx];
    const prevProject = projects[prevIdx];

    document.title = `${project.title} — ${data.site.name}`;

    // Back links preserve draft mode
    document.getElementById('backToProjects').href = homeHref('#work');
    document.getElementById('projectBrandLink').href = homeHref('');
    document.getElementById('projectBrandLink').textContent = data.site.name;
    document.getElementById('allProjectsFooterLink').href = homeHref('#work');

    // Header
    const numStr = `${String(currentIdx + 1).padStart(2, '0')} / ${String(projects.length).padStart(2, '0')}`;
    document.getElementById('projectEyebrow').innerHTML = `
      <span>PROJECT ${escapeHtml(numStr)}</span>
      <span class="project-eyebrow-sep">·</span>
      <span>${escapeHtml(project.category || 'Edit')}</span>
      <span class="project-eyebrow-sep">·</span>
      <span>${escapeHtml(project.year || '')}</span>
    `;

    document.getElementById('projectTitle').textContent = project.title;

    const clientLine = document.getElementById('projectClientLine');
    if (project.clientUrl) {
      clientLine.innerHTML = `Client: <a href="${escapeHtml(project.clientUrl)}" target="_blank" rel="noopener">${escapeHtml(project.client || '')}${project.clientHandle ? ' (' + escapeHtml(project.clientHandle) + ')' : ''} ↗</a>`;
    } else {
      clientLine.textContent = `Client: ${project.client || ''}${project.clientHandle ? ' · ' + project.clientHandle : ''}`;
    }

    // Video Theater Stage
    const shell = document.getElementById('videoShell');
    const parsed = buildVideoPlayer(shell, project);

    document.getElementById('theaterMeta').textContent =
      `SOURCE: ${parsed.providerLabel.toUpperCase()}  ·  FORMAT: ${(project.formatLabel || project.aspect || '9:16').toUpperCase()}`;

    const origLink = document.getElementById('originalVideoLink');
    if (parsed.originalUrl) {
      origLink.href = parsed.originalUrl;
      origLink.hidden = false;
    } else {
      origLink.hidden = true;
    }

    // Details & Credits
    document.getElementById('projectOverview').textContent = project.overview || project.role || '';
    document.getElementById('projectRole').textContent = project.role || '';

    const credits = [
      {
        k: 'Client',
        v: project.clientUrl
          ? `<a href="${escapeHtml(project.clientUrl)}" target="_blank" rel="noopener">${escapeHtml(project.client || '')} ↗</a>`
          : escapeHtml(project.client || '—')
      },
      { k: 'Category', v: escapeHtml(project.category || '—') },
      { k: 'Deliverables', v: escapeHtml(project.deliverables || parsed.providerLabel) },
      { k: 'Aspect Ratio', v: escapeHtml(project.formatLabel || project.aspect || '9:16') },
      { k: 'Year', v: escapeHtml(project.year || '—') },
      { k: 'Software & Craft', v: escapeHtml((project.tools || []).join(', ') || 'Premiere Pro, After Effects') }
    ];

    document.getElementById('creditsRows').innerHTML = credits.map((c) => `
      <div class="credit-row">
        <span class="credit-key">${c.k}</span>
        <span class="credit-val">${c.v}</span>
      </div>
    `).join('');

    const waHref = data.contact?.whatsapp || (data.contact?.phoneInternational ? `https://wa.me/${data.contact.phoneInternational.replace(/[^\d]/g, '')}` : '#');
    const bookBtn = document.getElementById('projectBookBtn');
    if (bookBtn) {
      const prefill = encodeURIComponent(`Hi Marwan, I saw "${project.title}" on your portfolio and would love to discuss a similar edit.`);
      bookBtn.href = waHref.includes('wa.me') ? `${waHref}?text=${prefill}` : waHref;
    }

    // Optional Project Stills
    const stillsWrap = document.getElementById('projectStillsWrap');
    const stillsGrid = document.getElementById('projectStillsGrid');
    if (Array.isArray(project.stills) && project.stills.length > 0) {
      stillsWrap.hidden = false;
      stillsGrid.innerHTML = '';
      project.stills.forEach((still) => {
        const src = window.VideoUtils.resolveAssetUrl(typeof still === 'string' ? still : still.imageUrl, './');
        const cap = typeof still === 'string' ? project.title : (still.caption || project.title);
        const img = document.createElement('img');
        img.src = src;
        img.alt = cap;
        img.style.cursor = 'zoom-in';
        img.addEventListener('click', () => openLightbox(src, cap));
        stillsGrid.appendChild(img);
      });
    } else {
      stillsWrap.hidden = true;
    }

    // Next / Previous Project Navigation
    const nextBanner = document.getElementById('nextProjectBanner');
    nextBanner.href = projectHref(nextProject.id);
    document.getElementById('nextProjectTitle').textContent = nextProject.title;
    document.getElementById('nextProjectMeta').textContent = `${nextProject.client || ''} · ${nextProject.category || ''}`;
    renderNextMedia(
      document.getElementById('nextProjectMedia'),
      nextProject,
      String(nextIdx + 1).padStart(2, '0')
    );

    const prevLink = document.getElementById('prevProjectLink');
    prevLink.href = projectHref(prevProject.id);
    prevLink.textContent = `← Previous: ${prevProject.title}`;

    // Share button
    document.getElementById('shareProjectBtn').onclick = () => {
      const url = window.location.href;
      if (navigator.share) {
        navigator.share({ title: `${project.title} — ${data.site.name}`, url }).catch(() => {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(() => showToast('Project link copied'));
      }
    };
  }

  // Lightbox
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxCaption = document.getElementById('lightboxCaption');

  function openLightbox(src, caption) {
    lightboxImg.src = src;
    lightboxCaption.textContent = caption;
    lightbox.classList.add('is-open');
  }
  function closeLightbox() {
    lightbox.classList.remove('is-open');
    lightboxImg.src = '';
  }
  document.getElementById('lightboxClose')?.addEventListener('click', closeLightbox);
  lightbox?.addEventListener('click', (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeLightbox();
  });

  async function init() {
    if (isDraftPreview) {
      const rawDraft = localStorage.getItem(DRAFT_KEY);
      if (rawDraft) {
        try {
          const draft = JSON.parse(rawDraft);
          document.getElementById('draftBanner').hidden = false;
          renderProjectPage(draft);
          return;
        } catch (err) {
          console.warn('Invalid draft:', err);
        }
      }
    }

    try {
      const res = await fetch('./data/portfolio.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      renderProjectPage(data);
    } catch (err) {
      console.error('Failed to load portfolio.json:', err);
      document.getElementById('projectTitle').textContent = 'Could not load project data.';
    }
  }

  init();
})();
