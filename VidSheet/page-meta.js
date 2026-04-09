// VidSheet - Page Meta Script
// Lightweight script that only checks video category/type

(() => {
  try {
    let category = '';
    let hasChapters = false;
    const videoTitle = document.title.replace(' - YouTube', '').trim();

    // Get category
    if (typeof ytInitialPlayerResponse !== 'undefined' && ytInitialPlayerResponse) {
      category = ytInitialPlayerResponse?.microformat?.playerMicroformatRenderer?.category || '';
    }
    if (!category) {
      const playerEl = document.querySelector('ytd-player');
      if (playerEl) {
        const resp = playerEl?.player_?.getPlayerResponse?.();
        category = resp?.microformat?.playerMicroformatRenderer?.category || '';
      }
    }
    if (!category) {
      const match = document.documentElement.innerHTML.match(/"category"\s*:\s*"([^"]+)"/);
      category = match?.[1] || '';
    }

    // Check for chapters
    hasChapters = document.querySelectorAll(
      'ytd-macro-markers-list-item-renderer, macro-markers-panel-item-view-model'
    ).length > 0;

    // Estimate transcript length from caption tracks
    let estimatedWords = 0;
    try {
      // Get video duration from player
      const moviePlayer = document.getElementById('movie_player');
      if (moviePlayer?.getDuration) {
        const durationSecs = moviePlayer.getDuration();
        // Average speaking rate: ~150 words/min
        estimatedWords = Math.round((durationSecs / 60) * 150);
      }
      if (!estimatedWords) {
        // Fallback: parse from duration element
        const durationEl = document.querySelector('.ytp-time-duration');
        if (durationEl) {
          const parts = durationEl.textContent.trim().split(':').map(Number);
          let secs = 0;
          if (parts.length === 3) secs = parts[0] * 3600 + parts[1] * 60 + parts[2];
          else if (parts.length === 2) secs = parts[0] * 60 + parts[1];
          estimatedWords = Math.round((secs / 60) * 150);
        }
      }
    } catch (e) {}

    window.postMessage({
      type: 'YT_STUDY_BUDDY_VIDEO_META',
      videoTitle: videoTitle,
      videoMeta: { category, hasChapters, estimatedWords }
    }, '*');
  } catch (e) {
    window.postMessage({
      type: 'YT_STUDY_BUDDY_VIDEO_META',
      videoTitle: '',
      videoMeta: { category: '', hasChapters: false }
    }, '*');
  }
})();
