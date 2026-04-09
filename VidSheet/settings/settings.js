// VidSheet - Settings Page

const PROVIDER_DEFAULTS = {
  openai: {
    model: 'gpt-4o-mini',
    needsKey: true,
    keyPlaceholder: 'sk-...',
    keyHelp: 'Your OpenAI API key',
    modelHelp: 'e.g., gpt-4o-mini, gpt-4o, gpt-4-turbo',
    info: `<ol>
      <li>Go to <a href="https://platform.openai.com/api-keys" target="_blank">platform.openai.com/api-keys</a></li>
      <li>Sign in or create an account</li>
      <li>Click "Create new secret key"</li>
      <li>Copy and paste the key above</li>
    </ol>
    <p class="policy-link">By using this provider you agree to <a href="https://openai.com/policies/privacy-policy" target="_blank">OpenAI's Privacy Policy</a> and <a href="https://openai.com/policies/terms-of-use" target="_blank">Terms of Use</a>.</p>`
  },
  anthropic: {
    model: 'claude-sonnet-4-20250514',
    needsKey: true,
    keyPlaceholder: 'sk-ant-...',
    keyHelp: 'Your Anthropic API key',
    modelHelp: 'e.g., claude-sonnet-4-20250514, claude-haiku-4-5-20251001',
    info: `<ol>
      <li>Go to <a href="https://console.anthropic.com/settings/keys" target="_blank">console.anthropic.com/settings/keys</a></li>
      <li>Sign in or create an account</li>
      <li>Click "Create Key"</li>
      <li>Copy and paste the key above</li>
    </ol>
    <p class="policy-link">By using this provider you agree to <a href="https://www.anthropic.com/legal/privacy" target="_blank">Anthropic's Privacy Policy</a> and <a href="https://www.anthropic.com/legal/consumer-terms" target="_blank">Terms of Service</a>.</p>`
  },
  gemini: {
    model: 'gemini-2.0-flash',
    needsKey: true,
    keyPlaceholder: 'AI...',
    keyHelp: 'Your Google AI API key',
    modelHelp: 'e.g., gemini-2.0-flash, gemini-1.5-pro',
    info: `<ol>
      <li>Go to <a href="https://aistudio.google.com/apikey" target="_blank">aistudio.google.com/apikey</a></li>
      <li>Sign in with your Google account</li>
      <li>Click "Create API key"</li>
      <li>Copy and paste the key above</li>
    </ol>
    <p class="policy-link">By using this provider you agree to <a href="https://policies.google.com/privacy" target="_blank">Google's Privacy Policy</a> and <a href="https://policies.google.com/terms" target="_blank">Terms of Service</a>.</p>`
  },
  perplexity: {
    model: 'sonar',
    needsKey: true,
    keyPlaceholder: 'pplx-...',
    keyHelp: 'Your Perplexity API key',
    modelHelp: 'e.g., sonar, sonar-pro, sonar-reasoning',
    info: `<ol>
      <li>Go to <a href="https://www.perplexity.ai/settings/api" target="_blank">perplexity.ai/settings/api</a></li>
      <li>Sign in or create an account</li>
      <li>Generate an API key</li>
      <li>Copy and paste the key above</li>
    </ol>
    <p class="policy-link">By using this provider you agree to <a href="https://www.perplexity.ai/privacy" target="_blank">Perplexity's Privacy Policy</a> and <a href="https://www.perplexity.ai/tos" target="_blank">Terms of Service</a>.</p>`
  },
  ollama: {
    model: 'llama3.2:latest',
    needsKey: false,
    modelHelp: 'e.g., llama3.2:latest, mistral, codellama',
    info: `<ol>
      <li>Install Ollama from <a href="https://ollama.ai" target="_blank">ollama.ai</a></li>
      <li>Run: <code>ollama pull llama3.2</code></li>
      <li>Make sure Ollama is running (default: http://localhost:11434)</li>
    </ol>
    <p class="policy-link">Ollama runs locally on your machine. No data is sent to external servers. See <a href="https://github.com/ollama/ollama/blob/main/LICENSE" target="_blank">Ollama's License</a>.</p>`
  }
};

const providerSelect = document.getElementById('provider');
const apiKeyGroup = document.getElementById('api-key-group');
const apiKeyInput = document.getElementById('api-key');
const apiKeyHelp = document.getElementById('api-key-help');
const baseUrlGroup = document.getElementById('base-url-group');
const baseUrlInput = document.getElementById('base-url');
const modelGroup = document.getElementById('model-group');
const modelInput = document.getElementById('model');
const modelHelp = document.getElementById('model-help');
const testBtn = document.getElementById('test-btn');
const saveBtn = document.getElementById('save-btn');
const testResult = document.getElementById('test-result');
const providerInfo = document.getElementById('provider-info');
const toggleKeyBtn = document.getElementById('toggle-key');

// Load saved config
document.addEventListener('DOMContentLoaded', loadConfig);

// Provider change
providerSelect.addEventListener('change', () => {
  const provider = providerSelect.value;
  updateFormForProvider(provider);
});

// Toggle API key visibility
toggleKeyBtn.addEventListener('click', () => {
  const isPassword = apiKeyInput.type === 'password';
  apiKeyInput.type = isPassword ? 'text' : 'password';
});

// Test connection
testBtn.addEventListener('click', testConnection);

// Save
document.getElementById('settings-form').addEventListener('submit', (e) => {
  e.preventDefault();
  saveConfig();
});

function updateFormForProvider(provider) {
  if (!provider) {
    apiKeyGroup.classList.add('hidden');
    baseUrlGroup.classList.add('hidden');
    modelGroup.classList.add('hidden');
    testBtn.disabled = true;
    saveBtn.disabled = true;
    providerInfo.innerHTML = '<p class="muted">Select a provider above to see instructions.</p>';
    return;
  }

  const defaults = PROVIDER_DEFAULTS[provider];

  // API Key
  if (defaults.needsKey) {
    apiKeyGroup.classList.remove('hidden');
    apiKeyInput.placeholder = defaults.keyPlaceholder;
    apiKeyHelp.textContent = defaults.keyHelp;
  } else {
    apiKeyGroup.classList.add('hidden');
  }

  // Base URL (Ollama only)
  if (provider === 'ollama') {
    baseUrlGroup.classList.remove('hidden');
    baseUrlInput.value = baseUrlInput.value || 'http://localhost:11434';
  } else {
    baseUrlGroup.classList.add('hidden');
  }

  // Model
  modelGroup.classList.remove('hidden');
  modelInput.placeholder = defaults.model;
  modelInput.value = modelInput.value || defaults.model;
  modelHelp.textContent = defaults.modelHelp;

  // Provider info
  providerInfo.innerHTML = defaults.info;

  // Enable buttons
  testBtn.disabled = false;
  saveBtn.disabled = false;

  hideTestResult();
}

async function loadConfig() {
  const data = await chrome.storage.local.get(['llmConfig']);
  const config = data.llmConfig;
  if (!config) return;

  providerSelect.value = config.provider || '';
  if (config.provider) {
    updateFormForProvider(config.provider);
    apiKeyInput.value = config.apiKey || '';
    baseUrlInput.value = config.baseUrl || 'http://localhost:11434';
    modelInput.value = config.model || PROVIDER_DEFAULTS[config.provider]?.model || '';
  }
}

async function saveConfig() {
  const config = getConfigFromForm();
  await chrome.storage.local.set({ llmConfig: config });
  showTestResult('Settings saved successfully!', 'success');
}

function getConfigFromForm() {
  return {
    provider: providerSelect.value,
    apiKey: apiKeyInput.value.trim(),
    model: modelInput.value.trim() || PROVIDER_DEFAULTS[providerSelect.value]?.model || '',
    baseUrl: baseUrlInput.value.trim() || 'http://localhost:11434'
  };
}

async function testConnection() {
  const config = getConfigFromForm();
  testBtn.disabled = true;
  testBtn.textContent = 'Testing...';
  hideTestResult();

  try {
    let response;

    switch (config.provider) {
      case 'openai':
        response = await fetch('https://api.openai.com/v1/models', {
          headers: { 'Authorization': `Bearer ${config.apiKey}` }
        });
        if (!response.ok) throw new Error(`OpenAI API error: ${response.status}`);
        showTestResult('Connected to OpenAI successfully!', 'success');
        break;

      case 'anthropic':
        // Anthropic doesn't have a simple models endpoint, so we send a tiny request
        response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': config.apiKey,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: config.model,
            max_tokens: 10,
            messages: [{ role: 'user', content: 'Hi' }]
          })
        });
        if (!response.ok) {
          const err = await response.text();
          throw new Error(`Anthropic API error: ${response.status} - ${err}`);
        }
        showTestResult('Connected to Anthropic successfully!', 'success');
        break;

      case 'gemini':
        response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?key=${config.apiKey}`
        );
        if (!response.ok) throw new Error(`Gemini API error: ${response.status}`);
        showTestResult('Connected to Google Gemini successfully!', 'success');
        break;

      case 'perplexity':
        response = await fetch('https://api.perplexity.ai/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.apiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            model: config.model,
            messages: [{ role: 'user', content: 'Hi' }],
            max_tokens: 10
          })
        });
        if (!response.ok) throw new Error(`Perplexity API error: ${response.status}`);
        showTestResult('Connected to Perplexity successfully!', 'success');
        break;

      case 'ollama':
        response = await fetch(`${config.baseUrl}/api/tags`);
        if (!response.ok) throw new Error(`Ollama error: ${response.status}`);
        const data = await response.json();
        const models = data.models?.map(m => m.name).join(', ') || 'none';
        showTestResult(`Connected to Ollama! Available models: ${models}`, 'success');
        break;

      default:
        throw new Error('Please select a provider');
    }
  } catch (err) {
    showTestResult(`Connection failed: ${err.message}`, 'error');
  } finally {
    testBtn.disabled = false;
    testBtn.textContent = 'Test Connection';
  }
}

function showTestResult(text, type) {
  testResult.textContent = text;
  testResult.className = type;
  testResult.classList.remove('hidden');
}

function hideTestResult() {
  testResult.classList.add('hidden');
  testResult.className = 'hidden';
}
