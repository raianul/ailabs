// Ollama Local Provider Adapter

async function ollamaGenerate(config, systemPrompt, userPrompt) {
  const baseUrl = config.baseUrl || 'http://localhost:11434';
  const model = config.model || 'llama3.2:latest';

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: 4096
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Ollama error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.message.content;
}
