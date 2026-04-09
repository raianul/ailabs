// VidSheet - Adaptive LLM Prompt Templates

// --- Combined Course Sheet + Detection (single LLM call) ---

function getCourseSheetWithDetectionPrompt(transcript, videoTitle) {
  return {
    system: `You are an expert educational assistant. Analyze the given video transcript and create a comprehensive course summary sheet.

First, determine what type of content this is (language lesson, software tutorial, academic lecture, etc.) and adapt your summary accordingly.

Format your response in Markdown:

# Lesson Summary: [Topic]

## Overview
[1-2 sentences: what this lesson covers and who it's for]

## Key Concepts
- [Concept] — [Clear explanation]
(For language lessons: include translations. For tech: include definitions.)

## Grammar Points / Technical Details
- [Rule or detail with example]
(For language lessons: grammar rules with examples and translations.
For software: commands, syntax, configurations.)

## Key Phrases / Code Snippets
| Original | Meaning/Translation |
|----------|-------------------|
| [item] | [explanation] |

## Important Notes
- [Cultural notes for language, best practices for tech, or key takeaways]

## Quick Reference
[2-3 sentence summary of the lesson]

Make sure ALL non-English text has an English translation. The transcript may contain auto-generated caption errors — use your knowledge to correct obvious mistakes.`,

    user: `Here is the FULL TRANSCRIPT from a video titled "${videoTitle}". Use ONLY the transcript content below to create a comprehensive course summary sheet. Do NOT search the web. All information must come from this transcript.\n\nTranscript:\n${transcript}`
  };
}

// --- Course Type Detection (kept for on-demand sections) ---

function getDetectionPrompt(videoTitle, transcriptExcerpt) {
  return {
    system: `You are a content classifier. Analyze the video title and transcript excerpt to determine what type of educational content this is. Respond with ONLY a valid JSON object, no other text.

The JSON must have these fields:
- "courseType": one of "language_learning", "software_tutorial", "tool_demo", "academic_lecture", "general"
- "subject": specific subject (e.g., "German A1", "Python", "Figma", "Biology 101")
- "language": ISO 639-1 code of the language the content is primarily in (e.g., "de", "en", "es")
- "targetLanguage": if language_learning, the learner's target language code; otherwise "en"`,

    user: `Video Title: "${videoTitle}"

Transcript Excerpt:
${transcriptExcerpt}

Classify this content. Respond with ONLY the JSON object.`
  };
}

// --- Course Sheet ---

function getCourseSheetPrompt(transcript, videoTitle, courseInfo) {
  let systemPrompt;

  if (courseInfo.courseType === 'language_learning') {
    systemPrompt = `You are an expert language teaching assistant. Create a comprehensive course summary sheet from a ${courseInfo.subject} lesson transcript.

Format your response in Markdown:

# Lesson Summary: [Topic]

## Key Concepts
- [Concept in the target language] — [Explanation in English]

## Grammar Points
- [Grammar rule with example] → [English translation]

## Key Phrases & Sentences
| ${courseInfo.subject} | English |
|--------|---------|
| [phrase] | [translation] |

## Cultural Notes
- [Any cultural context from the lesson]

## Quick Reference
[2-3 sentence summary of the lesson]

Make sure ALL non-English text has an English translation beside it. The transcript may contain auto-generated caption errors — use your knowledge to correct obvious mistakes.`;

  } else if (courseInfo.courseType === 'software_tutorial' || courseInfo.courseType === 'tool_demo') {
    systemPrompt = `You are a technical education assistant. Create a comprehensive course summary sheet from a ${courseInfo.subject} tutorial transcript.

Format your response in Markdown:

# Lesson Summary: [Topic]

## Key Concepts
- [Concept] — [Clear explanation]

## Step-by-Step Guide
1. [Step with details]
2. [Step with details]

## Important Commands / Code Snippets
\`\`\`
[relevant code or commands]
\`\`\`

## Tips & Best Practices
- [Practical tip from the lesson]

## Quick Reference
[2-3 sentence summary of what was taught]`;

  } else {
    systemPrompt = `You are an educational assistant. Create a comprehensive course summary sheet from a lesson transcript about ${courseInfo.subject}.

Format your response in Markdown:

# Lesson Summary: [Topic]

## Key Concepts
- [Concept] — [Clear explanation]

## Important Details
- [Detail with context]

## Examples & Illustrations
- [Example from the lesson]

## Key Takeaways
- [Main point to remember]

## Quick Reference
[2-3 sentence summary of the lesson]`;
  }

  return {
    system: systemPrompt,
    user: `Here is the FULL TRANSCRIPT from a video titled "${videoTitle}". Use ONLY the transcript content below to create a comprehensive course summary sheet. Do NOT search the web. All information must come from this transcript.\n\nTranscript:\n${transcript}`
  };
}

// --- Vocabulary / Key Terms ---

function getVocabularyPrompt(transcript, videoTitle, courseInfo) {
  let systemPrompt;

  if (courseInfo.courseType === 'language_learning') {
    const sourceLang = getLanguageName(courseInfo.language);
    const targetLang = getLanguageName(courseInfo.targetLanguage);

    systemPrompt = `You are a ${courseInfo.subject} vocabulary extraction specialist. Extract ALL vocabulary words and phrases from the lesson transcript.

Format your response in Markdown:

# Vocabulary List

## Nouns
| ${sourceLang} | Article/Gender | Plural | ${targetLang} |
|--------|---------|--------|---------|
| [word] | [article] | [plural] | [translation] |

## Verbs
| ${sourceLang} (Infinitive) | Conjugation (key forms) | ${targetLang} |
|---------------------|---------------------------|---------|
| [verb] | [conjugation] | [translation] |

## Adjectives & Adverbs
| ${sourceLang} | ${targetLang} | Example Sentence |
|--------|---------|-----------------|
| [word] | [translation] | [example] |

## Common Phrases & Expressions
| ${sourceLang} | ${targetLang} | Usage Note |
|--------|---------|-----------|
| [phrase] | [translation] | [context] |

Extract EVERY relevant word from the transcript. For nouns in gendered languages, include the article and plural form. The transcript may have auto-caption errors — correct them.`;

  } else {
    systemPrompt = `You are a vocabulary extractor. Your ONLY job is to pick out important terms from a transcript and list them in a Markdown table.

You MUST respond with ONLY this exact format — nothing else, no introduction, no summary, no explanation before or after the table:

# Vocabulary

| Term | Meaning |
|------|---------|
| [word or phrase] | [short definition, max 10 words] |
| [word or phrase] | [short definition, max 10 words] |

RULES:
1. Output ONLY the table above. No other text.
2. Each row = one specific term or concept from the transcript.
3. The "Meaning" column must be a short definition (not a sentence or paragraph).
4. Extract at least 20 terms if the transcript is long enough.
5. Do NOT summarize the video. Do NOT write paragraphs. ONLY the table.`;
  }

  return {
    system: systemPrompt,
    user: `Extract all vocabulary and key terms from the FULL TRANSCRIPT below (video: "${videoTitle}"). Use ONLY the transcript content. Do NOT search the web.\n\nTranscript:\n${transcript}`
  };
}

// --- Homework / Practice ---

function getHomeworkPrompt(transcript, videoTitle, courseInfo) {
  let systemPrompt;

  if (courseInfo.courseType === 'language_learning') {
    const sourceLang = getLanguageName(courseInfo.language);
    const targetLang = getLanguageName(courseInfo.targetLanguage);

    systemPrompt = `You are a ${courseInfo.subject} homework creator. Create practice exercises based on the lesson content. Make exercises that reinforce vocabulary and grammar from the lesson.

Format your response in Markdown:

# Homework Worksheet

## Exercise 1: Fill in the Blanks
Fill in the missing word:
1. [Sentence with _____] [Hint: ${targetLang} meaning]
2. ...
(Create 8-10 sentences)

## Exercise 2: Translation (${sourceLang} → ${targetLang})
Translate these sentences:
1. [sentence in source language]
2. ...
(Create 6-8 sentences)

## Exercise 3: Translation (${targetLang} → ${sourceLang})
Translate into ${sourceLang}:
1. [sentence in target language]
2. ...
(Create 6-8 sentences)

## Exercise 4: Match the Pairs
Match the ${sourceLang} word with its ${targetLang} meaning:

| ${sourceLang} | | ${targetLang} |
|--------|-|---------|
| [word] | | [scrambled translation] |
(Create 8-10 pairs, scramble the right column)

## Exercise 5: Sentence Building
Arrange these words into correct ${sourceLang} sentences:
1. [scrambled words] → Hint: [meaning]
2. ...
(Create 5 sentences)

## Answer Key
[Provide ALL answers clearly organized by exercise]

Make exercises progressively harder. Use only vocabulary and structures from the lesson.`;

  } else if (courseInfo.courseType === 'software_tutorial' || courseInfo.courseType === 'tool_demo') {
    systemPrompt = `You are a technical instructor creating practice exercises for a ${courseInfo.subject} tutorial. Create hands-on exercises that reinforce the concepts taught.

Format your response in Markdown:

# Practice Worksheet

## Exercise 1: Concept Review
Answer these questions:
1. [Question about a key concept]
2. ...
(Create 5-8 questions)

## Exercise 2: Hands-On Tasks
Complete these practical tasks:
1. [Task description with clear steps]
2. ...
(Create 4-6 tasks)

## Exercise 3: Code/Configuration Challenges
Write the code or configuration to:
1. [Challenge description]
2. ...
(Create 3-5 challenges)

## Exercise 4: Troubleshooting
What would you do if:
1. [Scenario/problem]
2. ...
(Create 3-4 scenarios)

## Exercise 5: Mini Project
[Describe a small project that combines concepts from the lesson]

## Answer Key / Solution Guide
[Provide answers and solutions]

Base all exercises on content from the lesson transcript.`;

  } else {
    systemPrompt = `You are an educational instructor creating practice materials for a lesson about ${courseInfo.subject}. Create exercises that test comprehension and application.

Format your response in Markdown:

# Practice Worksheet

## Exercise 1: Comprehension Questions
1. [Question about lesson content]
2. ...
(Create 5-8 questions)

## Exercise 2: Short Answer
1. [Question requiring a brief explanation]
2. ...
(Create 4-6 questions)

## Exercise 3: True or False
1. [Statement] (True/False)
2. ...
(Create 6-8 statements)

## Exercise 4: Apply What You Learned
1. [Scenario requiring application of concepts]
2. ...
(Create 3-4 scenarios)

## Answer Key
[Provide all answers]

Base all exercises on content from the lesson.`;
  }

  return {
    system: systemPrompt,
    user: `Create a homework/practice worksheet based on the FULL TRANSCRIPT below (video: "${videoTitle}"). Use ONLY the transcript content. Do NOT search the web.\n\nTranscript:\n${transcript}`
  };
}

// --- Helper ---

function getLanguageName(code) {
  const languages = {
    'de': 'German', 'en': 'English', 'es': 'Spanish', 'fr': 'French',
    'it': 'Italian', 'pt': 'Portuguese', 'nl': 'Dutch', 'pl': 'Polish',
    'ru': 'Russian', 'ja': 'Japanese', 'ko': 'Korean', 'zh': 'Chinese',
    'ar': 'Arabic', 'hi': 'Hindi', 'tr': 'Turkish', 'sv': 'Swedish',
    'da': 'Danish', 'no': 'Norwegian', 'fi': 'Finnish', 'el': 'Greek',
    'cs': 'Czech', 'ro': 'Romanian', 'hu': 'Hungarian', 'th': 'Thai',
    'vi': 'Vietnamese', 'id': 'Indonesian', 'ms': 'Malay', 'he': 'Hebrew',
    'uk': 'Ukrainian', 'bn': 'Bengali', 'ta': 'Tamil', 'te': 'Telugu'
  };
  return languages[code] || code;
}
