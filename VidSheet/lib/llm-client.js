// VidSheet - Unified LLM Client
// Routes requests to the correct provider adapter

// Provider adapters are loaded via importScripts in service-worker.js
// Each provides a function: providerGenerate(config, systemPrompt, userPrompt) → string

async function getLLMConfig() {
  const data = await chrome.storage.local.get(['llmConfig']);
  return data.llmConfig || null;
}

async function callLLM(config, systemPrompt, userPrompt) {
  if (!config || !config.provider) {
    throw new Error('No LLM provider configured. Please go to Settings.');
  }

  switch (config.provider) {
    case 'openai':
      return await openaiGenerate(config, systemPrompt, userPrompt);

    case 'anthropic':
      return await anthropicGenerate(config, systemPrompt, userPrompt);

    case 'gemini':
      return await geminiGenerate(config, systemPrompt, userPrompt);

    case 'ollama':
      return await ollamaGenerate(config, systemPrompt, userPrompt);

    case 'perplexity':
      return await perplexityGenerate(config, systemPrompt, userPrompt);

    default:
      throw new Error(`Unknown LLM provider: ${config.provider}`);
  }
}
