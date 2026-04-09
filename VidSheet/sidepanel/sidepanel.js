// VidSheet - Side Panel Logic

let keepAliveInterval = null;
let currentChannelName = '';
let currentChannelUrl = '';
let transcriptReady = false;
let generatedSections = []; // Track order of generated sections

document.addEventListener('DOMContentLoaded', async () => {
  await checkConfig();
  setupEventListeners();
  await checkForCachedResults();
  await checkVideoType();
});

async function checkConfig() {
  const config = await chrome.storage.local.get(['llmConfig']);
  if (!config.llmConfig || !config.llmConfig.provider) {
    document.getElementById('setup-prompt').classList.remove('hidden');
    document.getElementById('action-bar').classList.add('hidden');
  }
}

function setupEventListeners() {
  document.getElementById('settings-btn').addEventListener('click', () => chrome.runtime.openOptionsPage());
  document.getElementById('setup-btn')?.addEventListener('click', () => chrome.runtime.openOptionsPage());
  document.getElementById('warning-dismiss').addEventListener('click', () => hideWarning());

  // Action buttons
  document.getElementById('btn-course').addEventListener('click', () => requestGeneration('course-sheet'));
  document.getElementById('btn-vocabulary').addEventListener('click', () => requestGeneration('vocabulary'));
  document.getElementById('btn-homework').addEventListener('click', () => requestGeneration('homework'));

  // PDF button
  document.getElementById('pdf-btn').addEventListener('click', () => {
    const videoTitle = document.getElementById('video-title').textContent;
    exportAllGeneratedToPDF(videoTitle, currentChannelName, currentChannelUrl);
  });

  // Reset button
  document.getElementById('reset-btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'RESET_STATE' }).catch(() => {});
    resetToHome();
    checkVideoType();
  });

  chrome.runtime.onMessage.addListener(handleMessage);
}

function requestGeneration(section) {
  hideWarning();
  hideInstructions();

  // Disable ALL buttons during generation
  disableAllButtons();

  if (!transcriptReady) {
    // First click — need to extract transcript first
    showStatus('Extracting captions from video...');
    showNote('Please do not refresh or navigate away from the video while generating.');
    startKeepAlive();

    // Store which section to generate after transcript arrives
    window._pendingSection = section;
    chrome.runtime.sendMessage({ type: 'REQUEST_TRANSCRIPT' });
  } else {
    // Transcript already available — generate section directly
    const statusText = {
      'course-sheet': 'Generating course sheet...',
      'vocabulary': 'Extracting vocabulary...',
      'homework': 'Creating homework worksheet...'
    };
    showStatus(statusText[section]);
    showNote('Please do not refresh or navigate away from the video while generating.');
    startKeepAlive();
    chrome.runtime.sendMessage({ type: 'GENERATE_SECTION', section });
  }
}

function hideInstructions() {
  const el = document.getElementById('instructions');
  if (el) el.classList.add('hidden');
}

function handleMessage(message) {
  switch (message.type) {
    case 'STATUS_UPDATE':
      showStatus(message.text);
      break;

    case 'VIDEO_INFO':
      document.getElementById('video-title').textContent = message.videoTitle || '';
      if (message.channelName) currentChannelName = message.channelName;
      transcriptReady = true;

      // Update with actual word count
      if (message.wordCount) {
        showTranscriptInfo(message.wordCount, false);
      }

      // If there's a pending section, generate it now
      if (window._pendingSection) {
        const section = window._pendingSection;
        window._pendingSection = null;
        chrome.runtime.sendMessage({ type: 'GENERATE_SECTION', section });
      }
      break;

    case 'COURSE_DETECTED':
      displayCourseInfo(message.courseInfo, message.channelName, message.channelUrl);
      break;

    case 'SECTION_READY':
      appendSection(message.section, message.content);
      break;

    case 'ALL_COMPLETE':
    case 'SECTION_COMPLETE':
      hideStatus();
      hideNote();
      stopKeepAlive();
      enableUngenerated();
      // Show PDF button if there's content
      if (generatedSections.length > 0) {
        document.getElementById('pdf-btn').classList.remove('hidden');
      }
      break;

    case 'VIDEO_TYPE_OK':
      document.getElementById('video-title').textContent = message.videoTitle || '';
      if (message.estimatedWords) {
        showTranscriptInfo(message.estimatedWords, true);
      }
      break;

    case 'NOT_EDUCATIONAL':
      hideStatus();
      hideNote();
      stopKeepAlive();
      disableAllButtons();
      showWarning(message.reason + ' VidSheet works best with tutorials, courses, and educational videos.');
      break;

    case 'ERROR':
      hideStatus();
      hideNote();
      showWarning(message.text);
      stopKeepAlive();
      enableUngenerated();
      break;

  }
}

function displayCourseInfo(courseInfo, channelName, channelUrl) {
  if (channelName) { currentChannelName = channelName; currentChannelUrl = channelUrl || ''; }
  const badge = document.getElementById('course-badge');
  if (courseInfo?.subject) {
    let label = courseInfo.subject;
    if (courseInfo.courseType === 'language_learning') label = 'Language: ' + courseInfo.subject;
    else if (courseInfo.courseType === 'software_tutorial') label = 'Tutorial: ' + courseInfo.subject;
    badge.textContent = label;
    badge.classList.remove('hidden');
  }
}

function appendSection(sectionId, markdownContent) {
  const container = document.getElementById('generated-content');
  const labels = { 'course-sheet': 'Course Sheet', 'vocabulary': 'Vocabulary', 'homework': 'Homework Worksheet' };

  // Remove existing section if regenerating
  const existing = document.getElementById('gen-' + sectionId);
  if (existing) {
    existing.remove();
    generatedSections = generatedSections.filter(s => s !== sectionId);
  }

  // Create section element
  const section = document.createElement('div');
  section.className = 'gen-section';
  section.id = 'gen-' + sectionId;
  section.dataset.section = sectionId;

  const header = document.createElement('div');
  header.className = 'gen-section-header';
  header.textContent = labels[sectionId] || sectionId;

  const body = document.createElement('div');
  body.className = 'gen-section-body';
  if (typeof marked !== 'undefined') {
    body.innerHTML = marked.parse(markdownContent);
  } else {
    body.innerHTML = '<pre>' + escapeHtml(markdownContent) + '</pre>';
  }

  section.appendChild(header);
  section.appendChild(body);
  container.appendChild(section);

  generatedSections.push(sectionId);

  // Mark button as active
  const btnMap = { 'course-sheet': 'btn-course', 'vocabulary': 'btn-vocabulary', 'homework': 'btn-homework' };
  document.getElementById(btnMap[sectionId])?.classList.add('active');

  // Show PDF and reset buttons
  document.getElementById('pdf-btn').classList.remove('hidden');
  document.getElementById('reset-btn').classList.remove('hidden');
}

function resetToHome() {
  // Clear generated content
  document.getElementById('generated-content').innerHTML = '';
  generatedSections = [];
  transcriptReady = false;
  currentChannelName = '';
  currentChannelUrl = '';

  // Reset UI
  document.getElementById('video-title').textContent = 'Navigate to a YouTube video to get started';
  document.getElementById('course-badge').classList.add('hidden');
  document.getElementById('instructions').classList.remove('hidden');
  document.getElementById('pdf-btn').classList.add('hidden');
  document.getElementById('transcript-info').classList.add('hidden');
  hideStatus();
  hideNote();
  hideWarning();

  // Re-enable all buttons and remove active state
  ['btn-course', 'btn-vocabulary', 'btn-homework'].forEach(id => {
    const btn = document.getElementById(id);
    btn.disabled = false;
    btn.classList.remove('active');
  });
}

async function checkVideoType() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.includes('youtube.com/watch')) return;
    chrome.runtime.sendMessage({ type: 'CHECK_VIDEO_TYPE' });
  } catch (e) {}
}

function disableAllButtons() {
  document.getElementById('btn-course').disabled = true;
  document.getElementById('btn-vocabulary').disabled = true;
  document.getElementById('btn-homework').disabled = true;
}

function enableUngenerated() {
  const btnMap = { 'course-sheet': 'btn-course', 'vocabulary': 'btn-vocabulary', 'homework': 'btn-homework' };
  for (const [section, btnId] of Object.entries(btnMap)) {
    const btn = document.getElementById(btnId);
    if (generatedSections.includes(section)) {
      btn.disabled = true;
      btn.classList.add('active');
    } else {
      btn.disabled = false;
    }
  }
}

function showStatus(text) {
  document.getElementById('status-text').textContent = text;
  document.getElementById('status-bar').classList.remove('hidden');
}

function hideStatus() { document.getElementById('status-bar').classList.add('hidden'); }

function showTranscriptInfo(wordCount, isEstimate) {
  const infoEl = document.getElementById('transcript-info');
  if (!infoEl) return;

  const prefix = isEstimate ? '~' : '';
  let label = `${prefix}${wordCount.toLocaleString()} words`;
  let costClass = 'cost-low';

  if (wordCount > 10000) {
    label += ' — Long video. Higher LLM cost per call.';
    costClass = 'cost-high';
  } else if (wordCount > 5000) {
    label += ' — Medium length. Moderate LLM cost.';
    costClass = 'cost-medium';
  } else {
    label += ' — Short. Low LLM cost.';
  }

  infoEl.textContent = label;
  infoEl.className = 'transcript-info ' + costClass;
  infoEl.classList.remove('hidden');
}

function showNote(text) {
  document.getElementById('note-text').textContent = text;
  document.getElementById('note-bar').classList.remove('hidden');
}

function hideNote() { document.getElementById('note-bar').classList.add('hidden'); }

function showWarning(text) {
  document.getElementById('warning-text').textContent = text;
  document.getElementById('warning-bar').classList.remove('hidden');
}

function hideWarning() { document.getElementById('warning-bar').classList.add('hidden'); }

function startKeepAlive() {
  stopKeepAlive();
  keepAliveInterval = setInterval(() => {
    chrome.runtime.sendMessage({ type: 'KEEPALIVE' }).catch(() => {});
  }, 20000);
}

function stopKeepAlive() {
  if (keepAliveInterval) { clearInterval(keepAliveInterval); keepAliveInterval = null; }
}

async function checkForCachedResults() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url?.includes('youtube.com/watch')) return;
    const videoId = new URL(tab.url).searchParams.get('v');
    if (!videoId) return;

    const cached = await chrome.storage.local.get([`cache_${videoId}`]);
    const data = cached[`cache_${videoId}`];
    if (!data) return;

    document.getElementById('video-title').textContent = data.videoTitle || '';
    if (data.courseInfo) displayCourseInfo(data.courseInfo, data.channelName, data.channelUrl);

    transcriptReady = true;
    hideInstructions();

    if (data.results?.courseSheet) appendSection('course-sheet', data.results.courseSheet);
    if (data.results?.vocabulary) appendSection('vocabulary', data.results.vocabulary);
    if (data.results?.homework) appendSection('homework', data.results.homework);

    if (generatedSections.length > 0) {
      document.getElementById('pdf-btn').classList.remove('hidden');
    }
  } catch (e) {}
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
