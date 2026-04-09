// VidSheet - Page Script
// Runs in YouTube's MAIN world context
// Extracts transcript and posts back via window.postMessage

(async () => {
  try {
    const videoTitle = document.title.replace(' - YouTube', '').trim();

    // Method 1: Fetch captions via timedtext API
    const captionTracks = getCaptionTracks();
    if (captionTracks && captionTracks.length > 0) {
      const track = captionTracks.find(t => t.kind !== 'asr') || captionTracks[0];
      const transcript = await fetchTranscript(track.baseUrl);
      if (transcript && transcript.length > 10) {
        postTranscript(transcript, videoTitle);
        return;
      }
    }

    // Method 2: Read from the transcript DOM panel (works for all languages)
    const domTranscript = await fetchFromDOM();
    if (domTranscript && domTranscript.length > 10) {
      postTranscript(domTranscript, videoTitle);
      return;
    }

    // Method 3: Try innertube API
    const innertubeTranscript = await fetchViaInnertube();
    if (innertubeTranscript && innertubeTranscript.length > 10) {
      postTranscript(innertubeTranscript, videoTitle);
      return;
    }

    postTranscript('', videoTitle);
  } catch (err) {
    console.error('[VidSheet Page] Error:', err);
    postTranscript('', '');
  }
})();

function postTranscript(transcript, videoTitle) {
  const videoMeta = getVideoMeta();
  window.postMessage({
    type: 'YT_STUDY_BUDDY_TRANSCRIPT',
    transcript: transcript,
    videoTitle: videoTitle,
    videoMeta: videoMeta
  }, '*');
}

function getVideoMeta() {
  try {
    let category = '';
    let hasChapters = false;

    // Get category from player response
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
    hasChapters = document.querySelectorAll('ytd-macro-markers-list-item-renderer, macro-markers-panel-item-view-model').length > 0;

    return { category, hasChapters };
  } catch (e) {
    return { category: '', hasChapters: false };
  }
}

function getCaptionTracks() {
  try {
    if (typeof ytInitialPlayerResponse !== 'undefined' && ytInitialPlayerResponse) {
      const tracks = ytInitialPlayerResponse?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (tracks?.length > 0) return tracks;
    }
    const playerEl = document.querySelector('ytd-player');
    if (playerEl) {
      const resp = playerEl?.player_?.getPlayerResponse?.();
      const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (tracks?.length > 0) return tracks;
    }
    const moviePlayer = document.getElementById('movie_player');
    if (moviePlayer) {
      const resp = moviePlayer?.getPlayerResponse?.();
      const tracks = resp?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
      if (tracks?.length > 0) return tracks;
    }
  } catch (e) {}

  try {
    const html = document.documentElement.innerHTML;
    const idx = html.indexOf('"captionTracks":');
    if (idx === -1) return null;
    const arrStart = html.indexOf('[', idx);
    let depth = 0, arrEnd = -1;
    for (let i = arrStart; i < Math.min(html.length, arrStart + 10000); i++) {
      if (html[i] === '[') depth++;
      else if (html[i] === ']') { depth--; if (depth === 0) { arrEnd = i + 1; break; } }
    }
    if (arrEnd === -1) return null;
    let jsonStr = html.substring(arrStart, arrEnd)
      .replace(/\\u0026/g, '&').replace(/\\u003c/g, '<')
      .replace(/\\u003e/g, '>').replace(/\\u003d/g, '=');
    return JSON.parse(jsonStr);
  } catch (e) { return null; }
}

async function fetchTranscript(baseUrl) {
  for (const suffix of ['&fmt=json3', '']) {
    try {
      const resp = await fetch(baseUrl + suffix, { credentials: 'include' });
      const text = await resp.text();
      if (!text || text.length === 0) continue;

      try {
        const data = JSON.parse(text);
        if (data.events) {
          const segments = [];
          for (const event of data.events) {
            if (event.segs) {
              for (const seg of event.segs) {
                const t = (seg.utf8 || '').trim();
                if (t && t !== '\n') segments.push(t);
              }
            }
          }
          const result = segments.join(' ').replace(/\s+/g, ' ').trim();
          if (result.length > 10) return result;
        }
      } catch (e) {}

      const parser = new DOMParser();
      const doc = parser.parseFromString(text, 'text/xml');
      const els = doc.querySelectorAll('text');
      if (els.length > 0) {
        const segments = [];
        els.forEach(el => {
          const t = (el.textContent || '').replace(/\n/g, ' ').trim();
          if (t) segments.push(t);
        });
        const result = segments.join(' ');
        if (result.length > 10) return result;
      }
    } catch (e) {}
  }
  return '';
}

async function fetchFromDOM() {
  try {
    // Try to open transcript panel if not already open
    const expandBtn = document.querySelector('tp-yt-paper-button#expand');
    if (expandBtn) { expandBtn.click(); await new Promise(r => setTimeout(r, 500)); }

    // Click "Show transcript" button
    const allButtons = document.querySelectorAll(
      'ytd-video-description-transcript-section-renderer button, ' +
      'button.yt-spec-button-shape-next, ' +
      'ytd-button-renderer button'
    );
    for (const btn of allButtons) {
      if (btn.textContent.toLowerCase().includes('transcript')) {
        btn.click();
        await new Promise(r => setTimeout(r, 2000));
        break;
      }
    }

    // Strategy 1: Modern YouTube — transcript-segment-view-model elements
    const modernSegments = document.querySelectorAll('transcript-segment-view-model');
    if (modernSegments.length > 0) {
      const texts = [];
      modernSegments.forEach(el => {
        const t = el.textContent.trim();
        // Remove timestamp patterns like "0:05" or "12:34"
        const cleaned = t.replace(/^\d+:\d+:?\d*\s*/, '').trim();
        if (cleaned && cleaned.length > 1) texts.push(cleaned);
      });
      const result = texts.join(' ').replace(/\s+/g, ' ').trim();
      if (result.length > 10) return result;
    }

    // Strategy 2: Legacy YouTube — ytd-transcript-segment-renderer
    const legacySegments = document.querySelectorAll('ytd-transcript-segment-renderer');
    if (legacySegments.length > 0) {
      const texts = [];
      legacySegments.forEach(el => {
        const textEl = el.querySelector('.segment-text, yt-formatted-string');
        const t = (textEl || el).textContent.trim();
        const cleaned = t.replace(/^\d+:\d+:?\d*\s*/, '').trim();
        if (cleaned && cleaned.length > 1) texts.push(cleaned);
      });
      const result = texts.join(' ').replace(/\s+/g, ' ').trim();
      if (result.length > 10) return result;
    }

    // Strategy 3: Walk the transcript panel and grab all text nodes
    const panel = document.querySelector(
      '#panels ytd-engagement-panel-section-list-renderer, ' +
      'ytd-engagement-panel-section-list-renderer[target-id="engagement-panel-searchable-transcript"]'
    );
    if (panel) {
      const texts = [];
      const walker = document.createTreeWalker(panel, NodeFilter.SHOW_TEXT, null);
      let node;
      while (node = walker.nextNode()) {
        const t = node.textContent.trim();
        // Skip timestamps, headers, UI labels
        if (t && t.length > 2
            && !t.match(/^\d+:\d+:?\d*$/)
            && !t.match(/^\d+\s*seconds?$/)
            && t !== 'Transcript'
            && t !== 'Search transcript') {
          texts.push(t);
        }
      }
      const result = texts.join(' ').replace(/\s+/g, ' ').trim();
      if (result.length > 10) return result;
    }
  } catch (e) {}
  return '';
}

async function fetchViaInnertube() {
  try {
    const videoId = new URLSearchParams(window.location.search).get('v');
    if (!videoId) return '';

    let apiKey = '';
    if (typeof ytcfg !== 'undefined' && ytcfg.get) apiKey = ytcfg.get('INNERTUBE_API_KEY');
    if (!apiKey) {
      const match = document.documentElement.innerHTML.match(/"INNERTUBE_API_KEY"\s*:\s*"([^"]+)"/);
      apiKey = match?.[1] || '';
    }
    if (!apiKey) return '';

    let context;
    if (typeof ytcfg !== 'undefined' && ytcfg.get) context = ytcfg.get('INNERTUBE_CONTEXT');
    if (!context) context = { client: { clientName: 'WEB', clientVersion: '2.20250401.00.00' } };

    const inner = [0x0a, videoId.length, ...Array.from(videoId).map(c => c.charCodeAt(0))];
    const outer = [0x0a, inner.length, ...inner];
    const params = btoa(String.fromCharCode(...outer));

    const resp = await fetch('https://www.youtube.com/youtubei/v1/get_transcript?key=' + apiKey, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context, params })
    }).catch(() => null);
    if (!resp || !resp.ok) return '';

    const data = await resp.json();
    const texts = [];
    (function walk(obj) {
      if (!obj || typeof obj !== 'object') return;
      if (obj.transcriptCueRenderer) {
        const t = obj.transcriptCueRenderer?.cue?.simpleText;
        if (t) { texts.push(t); return; }
      }
      if (Array.isArray(obj)) obj.forEach(walk);
      else Object.values(obj).forEach(walk);
    })(data);
    return texts.join(' ').replace(/\s+/g, ' ').trim();
  } catch (e) { return ''; }
}
