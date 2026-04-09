// VidSheet - Content Script
// Injects page-script.js into YouTube's context to extract captions

(() => {
  if (window._vidSheetInjected) return;
  window._vidSheetInjected = true;

  // Listen for requests from service worker
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'EXTRACT_CAPTIONS') {
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('page-script.js');
      script.onload = () => script.remove();
      document.head.appendChild(script);
    }
    if (message.type === 'GET_VIDEO_META') {
      const script = document.createElement('script');
      script.src = chrome.runtime.getURL('page-meta.js');
      script.onload = () => script.remove();
      document.head.appendChild(script);
    }
  });

  // Listen for transcript data posted from page-script.js
  window.addEventListener('message', (event) => {
    try {
      if (event.data?.type === 'YT_STUDY_BUDDY_VIDEO_META') {
        chrome.runtime.sendMessage({
          type: 'VIDEO_META_READY',
          videoTitle: event.data.videoTitle || getVideoTitle(),
          videoMeta: event.data.videoMeta || {}
        });
      }
      if (event.data?.type === 'YT_STUDY_BUDDY_TRANSCRIPT') {
        const channelInfo = getChannelInfo();
        chrome.runtime.sendMessage({
          type: 'TRANSCRIPT_READY',
          transcript: event.data.transcript || '',
          videoTitle: event.data.videoTitle || getVideoTitle(),
          channelName: channelInfo.name,
          channelUrl: channelInfo.url,
          videoMeta: event.data.videoMeta || {}
        });
      }
    } catch (e) {
      // Extension context invalidated — page needs refresh
    }
  });

  function getVideoTitle() {
    return document.querySelector('h1.ytd-watch-metadata yt-formatted-string')?.textContent?.trim()
      || document.querySelector('meta[name="title"]')?.content
      || document.title.replace(' - YouTube', '').trim();
  }

  function getChannelInfo() {
    const channelEl = document.querySelector('ytd-channel-name yt-formatted-string a')
      || document.querySelector('ytd-channel-name a')
      || document.querySelector('#owner #channel-name a');
    return {
      name: channelEl?.textContent?.trim() || '',
      url: channelEl?.href || ''
    };
  }
})();
