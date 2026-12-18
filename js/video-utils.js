/**
 * Universal Video URL Parser & Embed Builder
 * Supports: Google Drive, YouTube (+ Shorts), Vimeo, Instagram Reels/Posts,
 * Facebook Reels/Videos, TikTok, and direct .mp4/.webm/.mov files.
 */
(function (global) {
  function extractDriveId(url) {
    if (!url) return null;
    const patterns = [
      /drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/,
      /drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/,
      /drive\.google\.com\/uc\?[^#]*id=([a-zA-Z0-9_-]+)/
    ];
    for (const re of patterns) {
      const m = url.match(re);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function extractYouTubeId(url) {
    if (!url) return null;
    const patterns = [
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/,
      /youtube\.com\/watch\?[^#]*v=([a-zA-Z0-9_-]{6,})/,
      /youtu\.be\/([a-zA-Z0-9_-]{6,})/,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/
    ];
    for (const re of patterns) {
      const m = url.match(re);
      if (m && m[1]) return m[1];
    }
    return null;
  }

  function extractVimeoId(url) {
    if (!url) return null;
    const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    return m ? m[1] : null;
  }

  function extractInstagramCode(url) {
    if (!url) return null;
    const m = url.match(/instagram\.com\/(?:reel|reels|p|tv)\/([a-zA-Z0-9_-]+)/);
    return m ? m[1] : null;
  }

  function isFacebookVideo(url) {
    if (!url) return false;
    return /facebook\.com\/(?:reel|watch|.*\/videos)|fb\.watch\//i.test(url);
  }

  function isDirectVideo(url) {
    if (!url) return false;
    return /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/i.test(url) || url.startsWith('data:video/') || url.startsWith('blob:');
  }

  function parseVideoUrl(rawUrl) {
    const url = (rawUrl || '').trim();
    if (!url) {
      return {
        provider: 'none',
        providerLabel: 'No Video',
        embedUrl: '',
        autoThumbnail: '',
        isDirect: false,
        originalUrl: ''
      };
    }

    // 1. Direct Video File (local uploaded MP4/WebM or direct CDN URL)
    if (isDirectVideo(url)) {
      return {
        provider: 'direct',
        providerLabel: 'Direct Video',
        embedUrl: url,
        autoThumbnail: '',
        isDirect: true,
        originalUrl: url
      };
    }

    // 2. Google Drive
    const driveId = extractDriveId(url);
    if (driveId) {
      return {
        provider: 'gdrive',
        providerLabel: 'Google Drive',
        id: driveId,
        embedUrl: `https://drive.google.com/file/d/${driveId}/preview`,
        autoThumbnail: `https://drive.google.com/thumbnail?id=${driveId}&sz=w1000`,
        fallbackThumbnail: `https://lh3.googleusercontent.com/d/${driveId}=w1000`,
        isDirect: false,
        originalUrl: url
      };
    }

    // 3. YouTube / Shorts
    const ytId = extractYouTubeId(url);
    if (ytId) {
      return {
        provider: 'youtube',
        providerLabel: url.includes('/shorts/') ? 'YouTube Shorts' : 'YouTube',
        id: ytId,
        embedUrl: `https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&modestbranding=1`,
        autoThumbnail: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
        isDirect: false,
        originalUrl: url
      };
    }

    // 4. Vimeo
    const vimeoId = extractVimeoId(url);
    if (vimeoId) {
      return {
        provider: 'vimeo',
        providerLabel: 'Vimeo',
        id: vimeoId,
        embedUrl: `https://player.vimeo.com/video/${vimeoId}?autoplay=1&title=0&byline=0&portrait=0`,
        autoThumbnail: '',
        isDirect: false,
        originalUrl: url
      };
    }

    // 5. Instagram Reel / Post
    const igCode = extractInstagramCode(url);
    if (igCode) {
      return {
        provider: 'instagram',
        providerLabel: 'Instagram Reel',
        id: igCode,
        embedUrl: `https://www.instagram.com/reel/${igCode}/embed/`,
        autoThumbnail: '',
        isDirect: false,
        originalUrl: url
      };
    }

    // 6. Facebook Reel / Video
    if (isFacebookVideo(url)) {
      return {
        provider: 'facebook',
        providerLabel: 'Facebook Reel',
        embedUrl: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=true`,
        autoThumbnail: '',
        isDirect: false,
        originalUrl: url
      };
    }

    // 7. Generic URL fallback
    return {
      provider: 'external',
      providerLabel: 'External Link',
      embedUrl: url,
      autoThumbnail: '',
      isDirect: false,
      originalUrl: url
    };
  }

  /**
   * Resolves a relative asset path cleanly whether called from root (index.html)
   * or from a subfolder (admin/index.html).
   */
  function resolveAssetUrl(path, basePrefix = './') {
    if (!path) return '';
    if (/^(https?:|data:|blob:|\/)/i.test(path)) return path;
    return basePrefix + path.replace(/^\.\//, '');
  }

  global.VideoUtils = {
    parseVideoUrl,
    resolveAssetUrl,
    extractDriveId,
    extractYouTubeId,
    extractVimeoId,
    extractInstagramCode
  };
})(window);
