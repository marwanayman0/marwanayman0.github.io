/* ==========================================================================
   Marxen Studio Admin — Zero-Code Visual Editor + Direct GitHub API Publisher
   ========================================================================== */
(function () {
  const DRAFT_KEY = 'marxen_portfolio_draft';
  const GH_CONFIG_KEY = 'marxen_github_config';

  let data = null;
  // Map of repoRelativePath -> { base64, previewDataUrl } for newly uploaded media awaiting publish
  const pendingUploads = new Map();

  function toast(msg, type = 'info') {
    const el = document.getElementById('studioToast');
    if (!el) return;
    el.textContent = msg;
    el.className = `studio-toast is-visible${type === 'success' ? ' is-success' : type === 'error' ? ' is-error' : ''}`;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('is-visible'), 3600);
  }

  function slugify(str) {
    return String(str || 'project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || `project-${Date.now()}`;
  }

  function saveDraftToLocal() {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch (err) {
      console.warn('Draft too large for localStorage preview (still publishable to GitHub):', err);
    }
    updateCounts();
  }

  function updateCounts() {
    const pCount = document.getElementById('tabCountProjects');
    const gCount = document.getElementById('tabCountGallery');
    if (pCount) pCount.textContent = String((data?.projects || []).length);
    if (gCount) gCount.textContent = String((data?.gallery?.items || []).length);

    const pendingEl = document.getElementById('pendingMediaCount');
    if (pendingEl) {
      pendingEl.textContent = pendingUploads.size > 0
        ? `${pendingUploads.size} new media file${pendingUploads.size > 1 ? 's' : ''} ready to upload`
        : '';
    }
  }

  /* ========================================================================
     Client-side Image Compression & Video File Reading
     ======================================================================== */
  function compressImageToUpload(file, maxWidth = 1600, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          let w = img.naturalWidth;
          let h = img.naturalHeight;
          if (w > maxWidth) {
            h = Math.round((h * maxWidth) / w);
            w = maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1];
          const cleanName = slugify(file.name.replace(/\.[^.]+$/, ''));
          const repoPath = `assets/uploads/${Date.now()}-${cleanName}.jpg`;
          resolve({ repoPath, base64, dataUrl });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function readSmallVideoToUpload(file) {
    return new Promise((resolve, reject) => {
      const maxBytes = 20 * 1024 * 1024; // 20 MB soft cap for GitHub API
      if (file.size > maxBytes) {
        reject(new Error('Video is larger than 20 MB. Please upload it to Google Drive, YouTube, or Instagram and paste the link instead!'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read video file'));
      reader.onload = () => {
        const dataUrl = reader.result;
        const base64 = dataUrl.split(',')[1];
        const ext = (file.name.split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
        const cleanName = slugify(file.name.replace(/\.[^.]+$/, ''));
        const repoPath = `assets/uploads/${Date.now()}-${cleanName}.${ext}`;
        resolve({ repoPath, base64, dataUrl });
      };
      reader.readAsDataURL(file);
    });
  }

  function resolvePreviewSrc(urlOrPath) {
    if (!urlOrPath) return '';
    if (pendingUploads.has(urlOrPath)) return pendingUploads.get(urlOrPath).dataUrl;
    return window.VideoUtils.resolveAssetUrl(urlOrPath, '../');
  }

  /* ========================================================================
     Tab Navigation
     ======================================================================== */
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
      document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('is-active', p.id === `panel-${target}`));
    });
  });

  /* ========================================================================
     RENDER ALL EDITORS
     ======================================================================== */
  function renderAll() {
    renderProjectsEditor();
    renderGalleryEditor();
    renderProfileEditor();
    renderSkillsAndPricingEditor();
    renderContactEditor();
    updateCounts();
  }

  /* --- 1. PROJECTS EDITOR --- */
  function renderProjectsEditor() {
    const list = document.getElementById('projectsEditorList');
    if (!list) return;
    list.innerHTML = '';

    (data.projects || []).forEach((proj, idx) => {
      const parsed = window.VideoUtils.parseVideoUrl(proj.videoUrl);
      const card = document.createElement('div');
      card.className = 'project-admin-card';

      const thumbPreviewSrc = proj.thumbnailUrl
        ? resolvePreviewSrc(proj.thumbnailUrl)
        : (parsed.autoThumbnail || '');

      card.innerHTML = `
        <div class="project-admin-head">
          <div class="project-admin-ident">
            <span class="proj-num-badge">${String(idx + 1).padStart(2, '0')}</span>
            <div>
              <strong style="font-size: 15px;">${escapeHtml(proj.title || 'Untitled Project')}</strong>
              <div style="font-size: 12.5px; color: var(--muted);">${escapeHtml(proj.client || 'No client yet')} · ${escapeHtml(proj.category || 'Uncategorized')}</div>
            </div>
            <span class="proj-provider-pill" data-role="provider-pill">${escapeHtml(parsed.providerLabel)}</span>
          </div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap;">
            <button type="button" class="btn btn-sm" data-act="up" ${idx === 0 ? 'disabled' : ''}>↑ Up</button>
            <button type="button" class="btn btn-sm" data-act="down" ${idx === data.projects.length - 1 ? 'disabled' : ''}>↓ Down</button>
            <button type="button" class="btn btn-danger btn-sm" data-act="delete">Delete</button>
          </div>
        </div>

        <div class="project-admin-body">
          <div class="field-grid">
            <div class="field is-full">
              <label>Video Link (Google Drive, Instagram Reel, Facebook Reel, YouTube, Vimeo, or MP4)</label>
              <input type="text" data-key="videoUrl" value="${escapeAttr(proj.videoUrl || '')}" placeholder="https://drive.google.com/file/d/... or https://www.instagram.com/reel/..." />
              <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; margin-top: 4px;">
                <span class="field-hint">Tip: For Google Drive videos, set sharing to “Anyone with the link → Viewer”.</span>
                <label class="file-input-label" style="padding: 5px 12px; font-size: 12px;">
                  <span>Or Upload Short MP4 (&lt;20MB)</span>
                  <input type="file" accept="video/mp4,video/webm" data-act="upload-video" />
                </label>
              </div>
            </div>

            <div class="field">
              <label>Project Title</label>
              <input type="text" data-key="title" value="${escapeAttr(proj.title || '')}" />
            </div>

            <div class="field">
              <label>Category</label>
              <input type="text" data-key="category" value="${escapeAttr(proj.category || '')}" placeholder="e.g. Medical & Educational, Sports & Vlog" />
            </div>

            <div class="field">
              <label>Client / Brand Name</label>
              <input type="text" data-key="client" value="${escapeAttr(proj.client || '')}" />
            </div>

            <div class="field">
              <label>Client Handle (optional)</label>
              <input type="text" data-key="clientHandle" value="${escapeAttr(proj.clientHandle || '')}" placeholder="@clienthandle" />
            </div>

            <div class="field">
              <label>Client Profile / Social Link (optional)</label>
              <input type="url" data-key="clientUrl" value="${escapeAttr(proj.clientUrl || '')}" placeholder="https://instagram.com/..." />
            </div>

            <div class="field">
              <label>Video Shape (Aspect Ratio)</label>
              <select data-key="aspect">
                <option value="9:16" ${proj.aspect !== '16:9' ? 'selected' : ''}>9:16 Vertical (Reels, TikTok, Shorts)</option>
                <option value="16:9" ${proj.aspect === '16:9' ? 'selected' : ''}>16:9 Widescreen (YouTube, Commercial)</option>
              </select>
            </div>

            <div class="field">
              <label>Format Badge Label</label>
              <input type="text" data-key="formatLabel" value="${escapeAttr(proj.formatLabel || '')}" placeholder="9:16 Vertical Reel" />
            </div>

            <div class="field">
              <label>Year</label>
              <input type="text" data-key="year" value="${escapeAttr(proj.year || '2025')}" />
            </div>

            <div class="field is-full">
              <label>What You Did (Role)</label>
              <input type="text" data-key="role" value="${escapeAttr(proj.role || '')}" placeholder="Video editing, pacing, visual storytelling." />
            </div>

            <div class="field is-full">
              <label>Full Project Details / Overview (shown on the partition & inside the project page)</label>
              <textarea data-key="overview">${escapeHtml(proj.overview || '')}</textarea>
            </div>

            <div class="field">
              <label>Deliverables Summary</label>
              <input type="text" data-key="deliverables" value="${escapeAttr(proj.deliverables || '')}" placeholder="Instagram Reel · Motion Graphics" />
            </div>

            <div class="field">
              <label>Software / Craft Used (comma separated)</label>
              <input type="text" data-key="tools" value="${escapeAttr((proj.tools || []).join(', '))}" placeholder="Adobe Premiere Pro, Adobe After Effects" />
            </div>

            <div class="field is-full">
              <label>Custom Thumbnail Image (Optional — overrides auto Drive/YouTube thumbnail)</label>
              <div class="upload-row">
                <div class="upload-preview" data-role="thumb-preview">
                  ${thumbPreviewSrc ? `<img src="${escapeAttr(thumbPreviewSrc)}" alt="Thumbnail" referrerpolicy="no-referrer" onerror="this.parentElement.textContent='Auto / Slate'" />` : 'Auto / Slate'}
                </div>
                <div class="upload-controls">
                  <label class="file-input-label">
                    <span>Upload Thumbnail Photo</span>
                    <input type="file" accept="image/*" data-act="upload-thumb" />
                  </label>
                  <button type="button" class="btn btn-sm" data-act="clear-thumb">Use Auto / Slate</button>
                </div>
              </div>
            </div>

            <div class="field is-full">
              <label>Extra Photos / Stills for This Project Page (Optional)</label>
              <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
                <label class="file-input-label" style="padding: 6px 13px; font-size: 12.5px;">
                  <span>+ Add Project Still Photo</span>
                  <input type="file" accept="image/*" multiple data-act="upload-stills" />
                </label>
                <span class="field-hint">Appears inside this project's dedicated page below the video.</span>
              </div>
              <div class="stills-mini-grid" data-role="stills-grid"></div>
            </div>
          </div>
        </div>
      `;

      // Bind text/select inputs
      card.querySelectorAll('[data-key]').forEach((input) => {
        const key = input.dataset.key;
        input.addEventListener('input', () => {
          if (key === 'tools') {
            proj.tools = input.value.split(',').map((s) => s.trim()).filter(Boolean);
          } else {
            proj[key] = input.value;
          }
          if (key === 'videoUrl') {
            const p = window.VideoUtils.parseVideoUrl(input.value);
            const pill = card.querySelector('[data-role="provider-pill"]');
            if (pill) pill.textContent = p.providerLabel;
          }
          if (key === 'title' || key === 'client' || key === 'category') {
            const headStrong = card.querySelector('.project-admin-ident strong');
            const headSub = card.querySelector('.project-admin-ident div > div');
            if (headStrong) headStrong.textContent = proj.title || 'Untitled Project';
            if (headSub) headSub.textContent = `${proj.client || 'No client yet'} · ${proj.category || 'Uncategorized'}`;
          }
          saveDraftToLocal();
        });
      });

      // Reorder / delete
      card.querySelector('[data-act="up"]').addEventListener('click', () => {
        if (idx === 0) return;
        [data.projects[idx - 1], data.projects[idx]] = [data.projects[idx], data.projects[idx - 1]];
        saveDraftToLocal();
        renderProjectsEditor();
      });

      card.querySelector('[data-act="down"]').addEventListener('click', () => {
        if (idx >= data.projects.length - 1) return;
        [data.projects[idx + 1], data.projects[idx]] = [data.projects[idx], data.projects[idx + 1]];
        saveDraftToLocal();
        renderProjectsEditor();
      });

      card.querySelector('[data-act="delete"]').addEventListener('click', () => {
        if (!confirm(`Delete "${proj.title || 'this project'}"?`)) return;
        data.projects.splice(idx, 1);
        saveDraftToLocal();
        renderProjectsEditor();
      });

      // Upload custom thumbnail
      card.querySelector('[data-act="upload-thumb"]').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const uploaded = await compressImageToUpload(file, 1200, 0.85);
          pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
          proj.thumbnailUrl = uploaded.repoPath;
          saveDraftToLocal();
          renderProjectsEditor();
          toast('Thumbnail attached! Click Publish Live when ready.', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });

      card.querySelector('[data-act="clear-thumb"]').addEventListener('click', () => {
        proj.thumbnailUrl = '';
        saveDraftToLocal();
        renderProjectsEditor();
      });

      // Upload short MP4
      card.querySelector('[data-act="upload-video"]').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const uploaded = await readSmallVideoToUpload(file);
          pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
          proj.videoUrl = uploaded.repoPath;
          saveDraftToLocal();
          renderProjectsEditor();
          toast('Short video attached! Click Publish Live to upload it.', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });

      // Render & upload extra project stills
      const stillsGrid = card.querySelector('[data-role="stills-grid"]');
      const renderStills = () => {
        stillsGrid.innerHTML = '';
        (proj.stills || []).forEach((st, sIdx) => {
          const path = typeof st === 'string' ? st : st.imageUrl;
          const chip = document.createElement('div');
          chip.className = 'still-chip';
          chip.innerHTML = `
            <img src="${escapeAttr(resolvePreviewSrc(path))}" alt="Still" />
            <button type="button" class="still-remove-btn" title="Remove">×</button>
          `;
          chip.querySelector('button').addEventListener('click', () => {
            proj.stills.splice(sIdx, 1);
            saveDraftToLocal();
            renderStills();
          });
          stillsGrid.appendChild(chip);
        });
      };
      renderStills();

      card.querySelector('[data-act="upload-stills"]').addEventListener('change', async (e) => {
        const files = Array.from(e.target.files || []);
        if (!files.length) return;
        proj.stills = proj.stills || [];
        for (const f of files) {
          try {
            const uploaded = await compressImageToUpload(f, 1500, 0.85);
            pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
            proj.stills.push({ imageUrl: uploaded.repoPath, caption: proj.title || '' });
          } catch (err) {
            toast(err.message, 'error');
          }
        }
        saveDraftToLocal();
        renderStills();
        toast(`Added ${files.length} still photo(s)!`, 'success');
      });

      list.appendChild(card);
    });
  }

  document.getElementById('addProjectBtn')?.addEventListener('click', () => {
    data.projects = data.projects || [];
    const newId = `project-${Date.now()}`;
    data.projects.unshift({
      id: newId,
      title: 'New Video Edit',
      client: 'Client Name',
      clientHandle: '@handle',
      clientUrl: '',
      category: 'Short-Form & Reels',
      formatLabel: '9:16 Vertical Reel',
      year: String(new Date().getFullYear()),
      aspect: '9:16',
      videoUrl: '',
      thumbnailUrl: '',
      role: 'Video editing, pacing, motion graphics.',
      overview: 'Describe what makes this edit stand out and the goals achieved for the client.',
      deliverables: 'Instagram Reel · Motion Graphics',
      tools: ['Adobe Premiere Pro', 'Adobe After Effects'],
      accentColor: '#2A619A',
      stills: []
    });
    saveDraftToLocal();
    renderProjectsEditor();
    toast('New project added at the top!', 'success');
  });

  /* --- 2. PHOTOS & STILLS GALLERY EDITOR --- */
  function renderGalleryEditor() {
    data.gallery = data.gallery || { enabled: false, title: 'Selected Frames & Stills', subtitle: '', items: [] };
    const enabledEl = document.getElementById('galleryEnabled');
    const titleEl = document.getElementById('galleryTitleInput');
    const subEl = document.getElementById('gallerySubtitleInput');

    enabledEl.checked = Boolean(data.gallery.enabled);
    titleEl.value = data.gallery.title || '';
    subEl.value = data.gallery.subtitle || '';

    enabledEl.onchange = () => { data.gallery.enabled = enabledEl.checked; saveDraftToLocal(); };
    titleEl.oninput = () => { data.gallery.title = titleEl.value; saveDraftToLocal(); };
    subEl.oninput = () => { data.gallery.subtitle = subEl.value; saveDraftToLocal(); };

    const grid = document.getElementById('galleryEditorList');
    grid.innerHTML = '';

    if (!data.gallery.items || data.gallery.items.length === 0) {
      grid.innerHTML = `<div class="card" style="grid-column: 1/-1; text-align: center; color: var(--muted);">No gallery photos uploaded yet. Click <strong>+ Upload Photo</strong> above to add stills or behind-the-scenes pictures.</div>`;
      return;
    }

    data.gallery.items.forEach((item, idx) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.style.padding = '14px';
      card.innerHTML = `
        <img src="${escapeAttr(resolvePreviewSrc(item.imageUrl))}" alt="" style="width: 100%; aspect-ratio: 4/3; object-fit: cover; border-radius: 10px; margin-bottom: 10px;" />
        <div class="field">
          <label>Caption</label>
          <input type="text" value="${escapeAttr(item.caption || '')}" placeholder="Behind the scenes / Color still" />
        </div>
        <div style="margin-top: 10px; display: flex; justify-content: flex-end;">
          <button type="button" class="btn btn-danger btn-sm">Delete Photo</button>
        </div>
      `;
      card.querySelector('input').addEventListener('input', (e) => {
        item.caption = e.target.value;
        saveDraftToLocal();
      });
      card.querySelector('button').addEventListener('click', () => {
        data.gallery.items.splice(idx, 1);
        saveDraftToLocal();
        renderGalleryEditor();
      });
      grid.appendChild(card);
    });
  }

  document.getElementById('addGalleryPhotoInput')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    data.gallery = data.gallery || { enabled: true, title: 'Selected Frames & Stills', subtitle: '', items: [] };
    data.gallery.items = data.gallery.items || [];
    for (const f of files) {
      try {
        const uploaded = await compressImageToUpload(f, 1600, 0.85);
        pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
        data.gallery.items.push({ imageUrl: uploaded.repoPath, caption: '' });
      } catch (err) {
        toast(err.message, 'error');
      }
    }
    data.gallery.enabled = true;
    saveDraftToLocal();
    renderGalleryEditor();
    toast(`Uploaded ${files.length} photo(s) to gallery!`, 'success');
    e.target.value = '';
  });

  /* --- 3. PROFILE & OPENING EDITOR --- */
  function renderProfileEditor() {
    const s = data.site;
    const bind = (id, key, isCheckbox = false) => {
      const el = document.getElementById(id);
      if (!el) return;
      if (isCheckbox) {
        el.checked = Boolean(s[key]);
        el.onchange = () => { s[key] = el.checked; saveDraftToLocal(); };
      } else {
        el.value = s[key] || '';
        el.oninput = () => { s[key] = el.value; saveDraftToLocal(); };
      }
    };

    bind('siteName', 'name');
    bind('siteAlias', 'alias');
    bind('siteHeroTitle', 'heroTitle');
    bind('siteHeroSubtitle', 'heroSubtitle');
    bind('siteHeadline', 'headline');
    bind('siteHeroCtaText', 'heroCtaText');
    bind('siteLocation', 'location');
    bind('siteTimezoneLabel', 'timezoneLabel');
    bind('siteAvailable', 'available', true);
    bind('siteTagTop', 'availabilityTagTop');
    bind('siteTagBottom', 'availabilityTagBottom');
    bind('siteBio', 'bio');
    bind('siteStyleSummary', 'styleSummary');

    const heroBgPreview = document.getElementById('heroBgPreview');
    heroBgPreview.innerHTML = s.heroBgImage
      ? `<img src="${escapeAttr(resolvePreviewSrc(s.heroBgImage))}" alt="Hero Sky" />`
      : 'Default Sky';

    const portraitPreview = document.getElementById('portraitPreview');
    portraitPreview.innerHTML = s.portraitUrl
      ? `<img src="${escapeAttr(resolvePreviewSrc(s.portraitUrl))}" alt="Portrait" />`
      : 'Monogram';
  }

  document.getElementById('heroBgFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await compressImageToUpload(file, 1920, 0.85);
      pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
      data.site.heroBgImage = uploaded.repoPath;
      saveDraftToLocal();
      renderProfileEditor();
      toast('Opening background updated!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('resetHeroBgBtn')?.addEventListener('click', () => {
    data.site.heroBgImage = 'assets/hero-sky.jpg';
    saveDraftToLocal();
    renderProfileEditor();
  });

  document.getElementById('portraitFile')?.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await compressImageToUpload(file, 1200, 0.86);
      pendingUploads.set(uploaded.repoPath, { base64: uploaded.base64, dataUrl: uploaded.dataUrl });
      data.site.portraitUrl = uploaded.repoPath;
      saveDraftToLocal();
      renderProfileEditor();
      toast('Portrait photo uploaded!', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  document.getElementById('clearPortraitBtn')?.addEventListener('click', () => {
    data.site.portraitUrl = '';
    saveDraftToLocal();
    renderProfileEditor();
  });

  /* --- 4. SKILLS, FOCUS AREAS & PRICING --- */
  function renderSkillsAndPricingEditor() {
    const swInput = document.getElementById('softwareInput');
    swInput.value = (data.software || []).join(', ');
    swInput.oninput = () => {
      data.software = swInput.value.split(',').map((s) => s.trim()).filter(Boolean);
      saveDraftToLocal();
    };

    const skInput = document.getElementById('skillsInput');
    skInput.value = (data.skills || []).join(', ');
    skInput.oninput = () => {
      data.skills = skInput.value.split(',').map((s) => s.trim()).filter(Boolean);
      saveDraftToLocal();
    };

    // Focus Areas
    const focusList = document.getElementById('focusEditorList');
    focusList.innerHTML = '';
    (data.focusAreas || []).forEach((item, idx) => {
      const box = document.createElement('div');
      box.style.cssText = 'padding: 14px; border-radius: 12px; background: var(--surface-soft); border: 1px solid var(--border);';
      box.innerHTML = `
        <div class="field-grid">
          <div class="field">
            <label>Focus Title</label>
            <input type="text" data-k="title" value="${escapeAttr(item.title || '')}" />
          </div>
          <div class="field">
            <label>Badge Color</label>
            <input type="text" data-k="accent" value="${escapeAttr(item.accent || '#007AFF')}" />
          </div>
          <div class="field is-full">
            <label>Short Description</label>
            <input type="text" data-k="detail" value="${escapeAttr(item.detail || '')}" />
          </div>
        </div>
        <div style="margin-top: 10px; display: flex; justify-content: flex-end;">
          <button type="button" class="btn btn-danger btn-sm">Remove</button>
        </div>
      `;
      box.querySelectorAll('[data-k]').forEach((inp) => {
        inp.addEventListener('input', () => {
          item[inp.dataset.k] = inp.value;
          saveDraftToLocal();
        });
      });
      box.querySelector('button').addEventListener('click', () => {
        data.focusAreas.splice(idx, 1);
        saveDraftToLocal();
        renderSkillsAndPricingEditor();
      });
      focusList.appendChild(box);
    });

    // Pricing
    data.pricing = data.pricing || { enabled: false, title: 'Packages & Rates', note: '', packages: [] };
    const pEnabled = document.getElementById('pricingEnabled');
    const pTitle = document.getElementById('pricingTitleInput');
    const pNote = document.getElementById('pricingNoteInput');
    pEnabled.checked = Boolean(data.pricing.enabled);
    pTitle.value = data.pricing.title || '';
    pNote.value = data.pricing.note || '';

    pEnabled.onchange = () => { data.pricing.enabled = pEnabled.checked; saveDraftToLocal(); };
    pTitle.oninput = () => { data.pricing.title = pTitle.value; saveDraftToLocal(); };
    pNote.oninput = () => { data.pricing.note = pNote.value; saveDraftToLocal(); };

    const pkgList = document.getElementById('pricingEditorList');
    pkgList.innerHTML = '';
    (data.pricing.packages || []).forEach((pkg, idx) => {
      const box = document.createElement('div');
      box.style.cssText = 'padding: 16px; border-radius: 12px; background: var(--surface-soft); border: 1px solid var(--border);';
      box.innerHTML = `
        <div class="field-grid">
          <div class="field">
            <label>Package Name</label>
            <input type="text" data-k="name" value="${escapeAttr(pkg.name || '')}" />
          </div>
          <div class="field">
            <label>Price (e.g. $50 or 1,500 EGP)</label>
            <input type="text" data-k="price" value="${escapeAttr(pkg.price || '')}" />
          </div>
          <div class="field">
            <label>Per / Cadence</label>
            <input type="text" data-k="cadence" value="${escapeAttr(pkg.cadence || '')}" placeholder="per video / per month" />
          </div>
          <div class="field">
            <label>Short Summary</label>
            <input type="text" data-k="description" value="${escapeAttr(pkg.description || '')}" />
          </div>
          <div class="field is-full">
            <label>Included Features (one per line)</label>
            <textarea data-k="features">${escapeHtml((pkg.features || []).join('\n'))}</textarea>
          </div>
        </div>
        <div style="margin-top: 10px; display: flex; justify-content: flex-end;">
          <button type="button" class="btn btn-danger btn-sm">Delete Package</button>
        </div>
      `;
      box.querySelectorAll('[data-k]').forEach((inp) => {
        inp.addEventListener('input', () => {
          if (inp.dataset.k === 'features') {
            pkg.features = inp.value.split('\n').map((s) => s.trim()).filter(Boolean);
          } else {
            pkg[inp.dataset.k] = inp.value;
          }
          saveDraftToLocal();
        });
      });
      box.querySelector('button').addEventListener('click', () => {
        data.pricing.packages.splice(idx, 1);
        saveDraftToLocal();
        renderSkillsAndPricingEditor();
      });
      pkgList.appendChild(box);
    });
  }

  document.getElementById('addFocusBtn')?.addEventListener('click', () => {
    data.focusAreas = data.focusAreas || [];
    data.focusAreas.push({ title: 'New Video Niche', detail: 'Describe this video category.', accent: '#007AFF', icon: 'film' });
    saveDraftToLocal();
    renderSkillsAndPricingEditor();
  });

  document.getElementById('addPackageBtn')?.addEventListener('click', () => {
    data.pricing = data.pricing || { enabled: false, title: 'Packages & Rates', note: '', packages: [] };
    data.pricing.packages.push({
      name: 'New Package',
      price: 'Custom',
      cadence: 'per project',
      description: 'Package description here.',
      features: ['Feature 1', 'Feature 2']
    });
    saveDraftToLocal();
    renderSkillsAndPricingEditor();
  });

  /* --- 5. CONTACT EDITOR --- */
  function renderContactEditor() {
    const c = data.contact;
    const bind = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.value = c[key] || '';
      el.oninput = () => { c[key] = el.value; saveDraftToLocal(); };
    };
    bind('contactPhone', 'phone');
    bind('contactPhoneIntl', 'phoneInternational');
    bind('contactWhatsapp', 'whatsapp');
    bind('contactEmail', 'email');
    bind('contactInstagram', 'instagram');
    bind('contactInstagramHandle', 'instagramHandle');
    bind('contactLinkedin', 'linkedin');
    bind('contactDrive', 'drivePortfolio');
    bind('contactYoutube', 'youtube');
    bind('contactTiktok', 'tiktok');
    bind('contactCtaHeadline', 'ctaHeadline');
    bind('contactCtaSubtext', 'ctaSubtext');
  }

  /* ========================================================================
     GITHUB OWNER AUTHENTICATION GATE & DIRECT PUBLISHING
     Only unlocks the Studio UI when GitHub verifies owner push/write access
     to THIS exact repository.
     ======================================================================== */
  let verifiedConfig = null;

  function getSavedGithubConfig() {
    try {
      return JSON.parse(localStorage.getItem(GH_CONFIG_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function detectHostedGithubRepo() {
    const host = window.location.hostname.toLowerCase();
    const pathParts = window.location.pathname.split('/').filter(Boolean);
    if (host.endsWith('.github.io')) {
      const owner = host.replace(/\.github\.io$/, '');
      const repo = (pathParts.length > 0 && pathParts[0].toLowerCase() !== 'admin')
        ? pathParts[0]
        : `${owner}.github.io`;
      return { owner, repo, branch: 'main', isLockedToHost: true };
    }
    return { owner: '', repo: '', branch: 'main', isLockedToHost: false };
  }

  async function verifyGithubOwner(cfg) {
    const headers = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json'
    };

    // 1. Verify repository access and explicit write/admin permission
    const repoRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}`,
      { headers, cache: 'no-store' }
    );
    if (repoRes.status === 401) {
      throw new Error('Invalid or expired GitHub token. Please check the token and try again.');
    }
    if (repoRes.status === 404) {
      throw new Error(`Repository "${cfg.owner}/${cfg.repo}" was not found or this token does not have access to it.`);
    }
    if (!repoRes.ok) {
      const errBody = await repoRes.json().catch(() => ({}));
      throw new Error(errBody.message || `GitHub verification failed (${repoRes.status}).`);
    }

    const repoData = await repoRes.json();
    const perms = repoData.permissions || {};
    if (!perms.push && !perms.admin) {
      throw new Error(`Access denied. This token does not have owner write permission for ${cfg.owner}/${cfg.repo}.`);
    }

    // 2. If token also allows reading /user, enforce exact repository owner match
    try {
      const userRes = await fetch('https://api.github.com/user', { headers, cache: 'no-store' });
      if (userRes.ok) {
        const userData = await userRes.json();
        const repoOwnerLogin = (repoData.owner?.login || cfg.owner).toLowerCase();
        if (userData.login && userData.login.toLowerCase() !== repoOwnerLogin) {
          throw new Error(`Access denied. Signed-in account "@${userData.login}" is not the owner of "${repoData.full_name}".`);
        }
      }
    } catch (err) {
      // Re-throw explicit owner mismatch; ignore 403 when using minimal repo-only fine-grained PAT
      if (err.message && err.message.startsWith('Access denied.')) throw err;
    }

    // 3. Also verify branch contents endpoint is reachable with this token
    const contentsRes = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/data/portfolio.json?ref=${encodeURIComponent(cfg.branch)}`,
      { headers, cache: 'no-store' }
    );
    if (contentsRes.status === 401 || contentsRes.status === 403) {
      throw new Error('Token is missing "Contents: Read and write" permission for this repository.');
    }

    return repoData;
  }

  function showGateError(message) {
    const errEl = document.getElementById('authError');
    if (!errEl) return;
    if (message) {
      errEl.textContent = message;
      errEl.hidden = false;
    } else {
      errEl.textContent = '';
      errEl.hidden = true;
    }
  }

  function lockStudio(reasonMsg = '') {
    verifiedConfig = null;
    const gate = document.getElementById('authGate');
    const app = document.getElementById('studioApp');
    if (app) app.hidden = true;
    if (gate) gate.hidden = false;
    document.title = 'Owner Access — Marxen Studio';
    showGateError(reasonMsg);
  }

  async function unlockStudio(cfg) {
    verifiedConfig = cfg;
    const gate = document.getElementById('authGate');
    const app = document.getElementById('studioApp');
    const txt = document.getElementById('ghStatusText');
    if (txt) {
      txt.textContent = `Owner Verified: ${cfg.owner}/${cfg.repo} (${cfg.branch || 'main'}) — ready for 1-click Publish Live.`;
    }
    if (gate) gate.hidden = true;
    if (app) app.hidden = false;
    document.title = 'Marxen Studio — Portfolio Editor';
    await loadInitialData();
  }

  function initAuthGate() {
    const detected = detectHostedGithubRepo();
    const saved = getSavedGithubConfig();

    const ownerInput = document.getElementById('gateOwner');
    const repoInput = document.getElementById('gateRepo');
    const branchInput = document.getElementById('gateBranch');
    const tokenInput = document.getElementById('gateToken');
    const lockedNote = document.getElementById('authLockedRepoNote');

    if (detected.isLockedToHost) {
      ownerInput.value = detected.owner;
      repoInput.value = detected.repo;
      ownerInput.readOnly = true;
      repoInput.readOnly = true;
      branchInput.value = saved?.branch || 'main';
      if (lockedNote) {
        lockedNote.textContent = `Locked to live repository: ${detected.owner}/${detected.repo}`;
        lockedNote.hidden = false;
      }
    } else if (saved) {
      ownerInput.value = saved.owner || '';
      repoInput.value = saved.repo || '';
      branchInput.value = saved.branch || 'main';
    }

    // Handle manual sign-in submit
    const form = document.getElementById('authForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      showGateError('');
      const submitBtn = document.getElementById('authSubmitBtn');
      const origText = submitBtn.textContent;

      const cfg = {
        owner: detected.isLockedToHost ? detected.owner : ownerInput.value.trim(),
        repo: detected.isLockedToHost ? detected.repo : repoInput.value.trim(),
        branch: branchInput.value.trim() || 'main',
        token: tokenInput.value.trim()
      };

      if (!cfg.owner || !cfg.repo || !cfg.token) {
        showGateError('Please enter your GitHub username, repository name, and owner token.');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying Owner...';

      try {
        await verifyGithubOwner(cfg);
        localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
        await unlockStudio(cfg);
        toast('Owner verified! Welcome to Marxen Studio.', 'success');
      } catch (err) {
        showGateError(err.message || 'Verification failed.');
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origText;
      }
    });

    // Lock & Sign Out button
    document.getElementById('signOutBtn')?.addEventListener('click', () => {
      localStorage.removeItem(GH_CONFIG_KEY);
      tokenInput.value = '';
      lockStudio('');
      toast('Studio locked and signed out.');
    });

    // Auto-verify previously saved owner session on load
    if (saved && saved.token && saved.owner && saved.repo) {
      // Enforce host repo lock if hosted on *.github.io
      const sessionCfg = detected.isLockedToHost
        ? { ...saved, owner: detected.owner, repo: detected.repo }
        : saved;
      const submitBtn = document.getElementById('authSubmitBtn');
      submitBtn.disabled = true;
      submitBtn.textContent = 'Checking Owner Session...';

      verifyGithubOwner(sessionCfg)
        .then(() => unlockStudio(sessionCfg))
        .catch(() => {
          localStorage.removeItem(GH_CONFIG_KEY);
          lockStudio('Your saved owner session expired or was revoked. Please enter your GitHub Owner Token again.');
        })
        .finally(() => {
          submitBtn.disabled = false;
          submitBtn.textContent = 'Verify Owner & Unlock';
        });
    } else {
      lockStudio('');
    }
  }

  async function githubPutFile(cfg, repoPath, contentBase64, commitMessage) {
    const apiBase = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${repoPath}`;
    const headers = {
      Authorization: `Bearer ${cfg.token}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json'
    };

    // Check existing SHA if updating an existing file
    let sha = null;
    const getRes = await fetch(`${apiBase}?ref=${encodeURIComponent(cfg.branch)}`, { headers });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }

    const body = {
      message: commitMessage,
      content: contentBase64,
      branch: cfg.branch
    };
    if (sha) body.sha = sha;

    const putRes = await fetch(apiBase, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body)
    });

    if (!putRes.ok) {
      const errBody = await putRes.json().catch(() => ({}));
      throw new Error(errBody.message || `Failed uploading ${repoPath} (${putRes.status})`);
    }
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary);
  }

  document.getElementById('publishBtn')?.addEventListener('click', async () => {
    const cfg = verifiedConfig || getSavedGithubConfig();
    if (!cfg || !cfg.owner || !cfg.repo || !cfg.token) {
      lockStudio('Please verify your GitHub Owner Token before publishing.');
      return;
    }

    const btn = document.getElementById('publishBtn');
    const origLabel = btn.textContent;
    btn.disabled = true;

    try {
      // 1. Upload any newly added media files still referenced in data
      const serialized = JSON.stringify(data);
      let uploadedCount = 0;
      for (const [repoPath, entry] of pendingUploads.entries()) {
        if (!serialized.includes(repoPath)) continue;
        btn.textContent = `Uploading media (${++uploadedCount})...`;
        await githubPutFile(cfg, repoPath, entry.base64, `Studio upload: ${repoPath}`);
      }

      // 2. Commit updated data/portfolio.json
      btn.textContent = 'Publishing portfolio...';
      const prettyJson = JSON.stringify(data, null, 2) + '\n';
      await githubPutFile(cfg, 'data/portfolio.json', utf8ToBase64(prettyJson), 'Update portfolio via Marxen Studio');

      pendingUploads.clear();
      localStorage.removeItem(DRAFT_KEY);
      updateCounts();
      toast('Published live! GitHub Pages will reflect your changes in ~30–60 seconds.', 'success');
    } catch (err) {
      console.error(err);
      toast(`Publish failed: ${err.message}`, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = origLabel;
    }
  });

  /* ========================================================================
     PREVIEW, EXPORT BACKUP & RESET
     ======================================================================== */
  document.getElementById('previewBtn')?.addEventListener('click', () => {
    // Store draft with preview data URLs resolved so newly uploaded local photos show in preview!
    const previewCopy = JSON.parse(JSON.stringify(data));
    const swapPaths = (obj) => {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach((k) => {
        const val = obj[k];
        if (typeof val === 'string' && pendingUploads.has(val)) {
          obj[k] = pendingUploads.get(val).dataUrl;
        } else if (typeof val === 'object') {
          swapPaths(val);
        }
      });
    };
    swapPaths(previewCopy);
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(previewCopy));
      window.open('../index.html?preview=draft', '_blank');
    } catch {
      toast('Preview images are large — click Publish Live directly or preview text edits.', 'error');
    }
  });

  document.getElementById('downloadJsonBtn')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(data, null, 2) + '\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'portfolio.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('Downloaded portfolio.json backup!', 'success');
  });

  document.getElementById('resetDraftBtn')?.addEventListener('click', async () => {
    if (!confirm('Discard unsaved local edits and reload live data?')) return;
    localStorage.removeItem(DRAFT_KEY);
    pendingUploads.clear();
    await loadInitialData(true);
    toast('Reloaded live portfolio data.');
  });

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str);
  }

  async function loadInitialData(ignoreDraft = false) {
    if (!ignoreDraft) {
      const savedDraft = localStorage.getItem(DRAFT_KEY);
      if (savedDraft) {
        try {
          data = JSON.parse(savedDraft);
          renderAll();
          return;
        } catch { /* ignore */ }
      }
    }

    try {
      const res = await fetch('../data/portfolio.json', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      data = await res.json();
      renderAll();
    } catch (err) {
      console.error(err);
      toast('Open via GitHub Pages or a local server to load portfolio data.', 'error');
    }
  }

  initAuthGate();
})();
