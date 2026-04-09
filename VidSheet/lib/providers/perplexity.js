// Perplexity Provider Adapter

async function perplexityGenerate(config, systemPrompt, userPrompt) {
  const response = await fetch('https://api.perplexity.ai/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: config.model || 'sonar',
      messages: [
        { role: 'system', content: systemPrompt + '\n\nIMPORTANT: Use ONLY the content provided by the user. Do NOT perform any web searches. Analyze only what is given.' },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.3,
      max_tokens: 4096,
      search_recency_filter: 'none'
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Perplexity API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  return data.choices[0].message.content;
}
