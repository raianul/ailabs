// VidSheet - Service Worker (Orchestrator)

importScripts(
  'lib/providers/openai.js',
  'lib/providers/anthropic.js',
  'lib/providers/gemini.js',
  'lib/providers/ollama.js',
  'lib/providers/perplexity.js',
  'lib/llm-client.js',
  'lib/prompts.js'
);

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

let currentState = {
  transcript: null,
  videoTitle: null,
  channelName: '',
  channelUrl: '',
  courseInfo: null,
  results: {}
};

let generationId = 0;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'REQUEST_TRANSCRIPT':
      handleTranscriptRequest();
      break;

    case 'CHECK_VIDEO_TYPE':
      checkVideoType();
      break;

    case 'VIDEO_META_READY':
      handleVideoMetaCheck(message.videoTitle, message.videoMeta);
      break;

    case 'TRANSCRIPT_READY':
      handleTranscriptReady(message.transcript, message.videoTitle, message.channelName, message.channelUrl);
      break;

    case 'TRANSCRIPT_ERROR':
      broadcastToSidePanel({ type: 'ERROR', text: message.error });
      break;

    case 'GENERATE_SECTION':
      handleGenerateSection(message.section);
      break;

    case 'RESET_STATE':
      currentState = { transcript: null, videoTitle: null, channelName: '', channelUrl: '', courseInfo: null, results: {} };
      break;

    case 'KEEPALIVE':
      break;

    case 'GET_STATE':
      sendResponse(currentState);
      return true;
  }
});

async function checkVideoType() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url?.includes('youtube.com/watch')) return;

    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'GET_VIDEO_META' });
    } catch (e) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-script.js'] });
        await new Promise(r => setTimeout(r, 500));
        await chrome.tabs.sendMessage(tab.id, { type: 'GET_VIDEO_META' });
      } catch (e2) {}
    }
  } catch (e) {}
}

function handleVideoMetaCheck(videoTitle, videoMeta) {
  console.log('[VidSheet SW] Video meta check:', videoTitle, 'category:', videoMeta?.category, 'chapters:', videoMeta?.hasChapters);
  const eduCheck = isEducationalVideo(videoTitle || '', videoMeta || {});
  if (!eduCheck.isEducational) {
    broadcastToSidePanel({
      type: 'NOT_EDUCATIONAL',
      reason: eduCheck.reason,
      category: videoMeta?.category || ''
    });
  } else {
    broadcastToSidePanel({
      type: 'VIDEO_TYPE_OK',
      videoTitle: videoTitle,
      estimatedWords: videoMeta?.estimatedWords || 0
    });
  }
}

async function handleTranscriptRequest() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url?.includes('youtube.com/watch')) {
      broadcastToSidePanel({ type: 'ERROR', text: 'Please navigate to a YouTube video first.' });
      return;
    }
    try {
      await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_CAPTIONS' });
    } catch (e) {
      try {
        await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content-script.js'] });
        await new Promise(r => setTimeout(r, 500));
        await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_CAPTIONS' });
      } catch (e2) {
        broadcastToSidePanel({ type: 'ERROR', text: 'Could not connect to YouTube page. Please refresh the page and try again.' });
      }
    }
  } catch (err) {
    broadcastToSidePanel({ type: 'ERROR', text: 'Failed to communicate with YouTube tab: ' + err.message });
  }
}

function handleTranscriptReady(transcript, videoTitle, channelName, channelUrl) {
  if (!transcript || transcript.trim().length < 10) {
    broadcastToSidePanel({
      type: 'ERROR',
      text: 'Transcript appears to be empty. Please refresh the YouTube page and try again.'
    });
    return;
  }

  currentState.transcript = transcript;
  currentState.videoTitle = videoTitle;
  currentState.channelName = channelName || '';
  currentState.channelUrl = channelUrl || '';

  const wordCount = transcript.split(/\s+/).length;

  broadcastToSidePanel({
    type: 'VIDEO_INFO',
    videoTitle,
    channelName: channelName || '',
    wordCount
  });
}

function isEducationalVideo(title, meta) {
  const category = (meta.category || '').toLowerCase();
  const titleLower = title.toLowerCase();

  // Categories that are clearly educational — always allow
  const eduCategories = ['education', 'science & technology', 'howto & style'];

  // Title keywords that suggest educational content
  const eduKeywords = [
    'tutorial', 'course', 'lesson', 'learn', 'lecture', 'chapter',
    'beginner', 'advanced', 'guide', 'how to', 'howto', 'explained',
    'introduction', 'intro to', 'basics', 'fundamentals',
    'a1', 'a2', 'b1', 'b2', 'c1', 'c2',
    'class', 'training', 'workshop', 'bootcamp', 'masterclass',
    'crash course', 'deep dive', 'walkthrough', 'step by step',
    'for beginners', 'from scratch', 'complete guide',
    'teil', 'lektion', 'kurs',
    'পাঠ', 'শিখুন', 'টিউটোরিয়াল', 'শিক্ষা',
    'lección', 'curso', 'aprender',
    'teach', 'coding', 'programming', 'develop'
  ];

  // If category is educational — allow
  if (eduCategories.includes(category)) {
    return { isEducational: true };
  }

  // If title has educational keywords — allow regardless of category
  if (eduKeywords.some(k => titleLower.includes(k))) {
    return { isEducational: true };
  }

  // Everything else is blocked
  const displayCategory = meta.category || 'Unknown';
  return {
    isEducational: false,
    reason: `This video is categorized as "${displayCategory}". VidSheet only works with educational content (tutorials, courses, lectures).`
  };
}

async function handleGenerateSection(section) {
  if (!currentState.transcript) {
    broadcastToSidePanel({ type: 'ERROR', text: 'No transcript available. Please try again.' });
    return;
  }

  generationId++;
  const thisGeneration = generationId;

  try {
    const config = await getLLMConfig();
    if (!config || !config.provider) {
      broadcastToSidePanel({ type: 'ERROR', text: 'Please configure your LLM provider in Settings first.' });
      return;
    }

    const { videoTitle } = currentState;

    // Truncate transcript for models with small context windows
    const MAX_WORDS = 3000;
    let transcript = currentState.transcript;
    const words = transcript.split(/\s+/);
    let truncated = false;
    if (words.length > MAX_WORDS) {
      transcript = words.slice(0, MAX_WORDS).join(' ');
      truncated = true;
      broadcastToSidePanel({
        type: 'STATUS_UPDATE',
        text: `Transcript truncated to ${MAX_WORDS} words (original: ${words.length}). Use a larger model for full coverage.`
      });
    }

    // Detect course info if not already done (from first generation)
    if (!currentState.courseInfo) {
      currentState.courseInfo = detectCourseInfoFromTitle(videoTitle);
    }
    const courseInfo = currentState.courseInfo;

    let result;
    if (section === 'course-sheet') {
      broadcastToSidePanel({ type: 'STATUS_UPDATE', text: 'Generating course sheet...' });
      const prompt = getCourseSheetWithDetectionPrompt(transcript, videoTitle);
      result = await callLLM(config, prompt.system, prompt.user);
      if (generationId !== thisGeneration) return;
      // Update course info from generated content
      currentState.courseInfo = detectCourseInfoFromResponse(result, videoTitle);
      broadcastToSidePanel({ type: 'COURSE_DETECTED', courseInfo: currentState.courseInfo, channelName: currentState.channelName, channelUrl: currentState.channelUrl });

    } else if (section === 'vocabulary') {
      broadcastToSidePanel({ type: 'STATUS_UPDATE', text: 'Extracting vocabulary...' });
      const prompt = getVocabularyPrompt(transcript, videoTitle, courseInfo);
      result = await callLLM(config, prompt.system, prompt.user);
      if (generationId !== thisGeneration) return;

    } else if (section === 'homework') {
      broadcastToSidePanel({ type: 'STATUS_UPDATE', text: 'Creating homework worksheet...' });
      const prompt = getHomeworkPrompt(transcript, videoTitle, courseInfo);
      result = await callLLM(config, prompt.system, prompt.user);
      if (generationId !== thisGeneration) return;
    }

    // Store result
    const resultKey = { 'course-sheet': 'courseSheet', 'vocabulary': 'vocabulary', 'homework': 'homework' }[section];
    currentState.results[resultKey] = result;

    broadcastToSidePanel({ type: 'SECTION_READY', section, content: result });
    broadcastToSidePanel({ type: 'SECTION_COMPLETE', section });

    await cacheResults(currentState);

  } catch (err) {
    broadcastToSidePanel({ type: 'ERROR', text: 'Generation failed: ' + err.message });
  }
}

function detectCourseInfoFromTitle(videoTitle) {
  const lower = videoTitle.toLowerCase();
  const langMap = { german: 'de', french: 'fr', spanish: 'es', japanese: 'ja', korean: 'ko',
    chinese: 'zh', arabic: 'ar', italian: 'it', portuguese: 'pt', deutsch: 'de' };
  for (const [name, code] of Object.entries(langMap)) {
    if (lower.includes(name)) {
      return { courseType: 'language_learning', subject: videoTitle, language: code, targetLanguage: 'en' };
    }
  }
  const techKeywords = ['code', 'programming', 'python', 'javascript', 'react', 'tutorial', 'software', 'api'];
  if (techKeywords.some(k => lower.includes(k))) {
    return { courseType: 'software_tutorial', subject: videoTitle, language: 'en', targetLanguage: 'en' };
  }
  return { courseType: 'general', subject: videoTitle, language: 'en', targetLanguage: 'en' };
}

function detectCourseInfoFromResponse(response, videoTitle) {
  const lower = (response + ' ' + videoTitle).toLowerCase();
  const langMap = { german: 'de', french: 'fr', spanish: 'es', japanese: 'ja', korean: 'ko',
    chinese: 'zh', arabic: 'ar', italian: 'it', portuguese: 'pt', deutsch: 'de' };
  for (const [name, code] of Object.entries(langMap)) {
    if (lower.includes(name)) {
      return { courseType: 'language_learning', subject: videoTitle, language: code, targetLanguage: 'en' };
    }
  }
  const techKeywords = ['code', 'programming', 'function', 'variable', 'api', 'install', 'command', 'python', 'javascript'];
  if (techKeywords.some(k => lower.includes(k))) {
    return { courseType: 'software_tutorial', subject: videoTitle, language: 'en', targetLanguage: 'en' };
  }
  return { courseType: 'general', subject: videoTitle, language: 'en', targetLanguage: 'en' };
}

async function cacheResults(state) {
  try {
    const url = await getCurrentVideoUrl();
    if (url) {
      const videoId = new URL(url).searchParams.get('v');
      if (videoId) {
        await chrome.storage.local.set({
          [`cache_${videoId}`]: {
            videoTitle: state.videoTitle,
            courseInfo: state.courseInfo,
            channelName: state.channelName,
            channelUrl: state.channelUrl,
            results: state.results,
            timestamp: Date.now()
          }
        });
      }
    }
  } catch (e) {}
}

async function getCurrentVideoUrl() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.url;
}

function broadcastToSidePanel(message) {
  chrome.runtime.sendMessage(message).catch(() => {});
}
