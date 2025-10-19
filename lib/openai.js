const axios = require('axios');

class OpenAIError extends Error {
  constructor(message, code, statusCode = null) {
    super(message);
    this.name = 'OpenAIError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Generate a structured summary with citations from content chunks
 * @param {object} article - Article metadata (title, url, etc.)
 * @param {Array} chunks - Content chunks with chunkId and text
 * @param {object} options - Generation options
 * @returns {object} - AI-generated summary with citations
 */
async function generateStructuredSummary(article, chunks, options = {}) {
  const {
    maxTokens = 1500,
    temperature = 0.3,
    model = 'gpt-4o-mini'
  } = options;

  const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
  
  if (!OPENAI_API_KEY) {
    throw new OpenAIError('OpenAI API key not configured', 'NO_API_KEY', 500);
  }

  // Build the prompt with chunks
  const chunksText = chunks.map(chunk => 
    `[${chunk.chunkId}] ${chunk.text}`
  ).join('\n\n');

  const systemPrompt = `You are a research assistant that creates structured summaries with accurate citations. Your task is to analyze webpage content and extract key insights with precise source citations.

CRITICAL REQUIREMENTS:
1. ONLY cite text that appears verbatim in the provided chunks
2. Use exact quotes from the chunks (10-200 characters)
3. Reference chunks by their IDs (e.g., c001, c002)
4. Assign confidence levels based on how well the source supports the claim
5. Respond ONLY with valid JSON - no other text

CONFIDENCE LEVELS:
- 1.0: Direct quote or explicit statement
- 0.8: Strong implication with clear evidence
- 0.6: Reasonable inference with good support
- 0.4: Weak inference or indirect evidence

JSON STRUCTURE:
{
  "title": "Page title",
  "url": "Source URL", 
  "summary": {
    "mainIdeas": [
      {
        "id": "idea-1",
        "text": "Main insight or finding (your analysis)",
        "citations": [
          {
            "chunkId": "c001",
            "quote": "exact text from chunk (10-200 chars)",
            "confidence": 0.9
          }
        ]
      }
    ],
    "detailedNotes": [
      {
        "id": "note-1", 
        "text": "Detailed analysis or supporting point",
        "citations": [
          {
            "chunkId": "c002",
            "quote": "supporting quote from content",
            "confidence": 0.8
          }
        ]
      }
    ]
  }
}`;

  const userPrompt = `Analyze this webpage and create a structured summary with citations:

TITLE: ${article.title || 'Untitled'}
URL: ${article.sourceUrl || 'Unknown'}
SITE: ${article.meta?.siteName || 'Unknown'}

CONTENT CHUNKS:
${chunksText}

Create 3-5 main ideas and 3-7 detailed notes. Each must have at least one citation with an exact quote from the chunks above. Focus on the most important insights and findings.`;

  try {
    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model,
        messages: [
          {
            role: 'system',
            content: systemPrompt
          },
          {
            role: 'user',
            content: userPrompt
          }
        ],
        max_tokens: maxTokens,
        temperature,
        response_format: { type: "json_object" }
      },
      {
        headers: {
          'Authorization': `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json'
        },
        timeout: 30000
      }
    );

    const content = response.data.choices[0].message.content.trim();
    
    // Parse and validate the JSON response
    let parsedResponse;
    try {
      parsedResponse = JSON.parse(content);
    } catch (parseError) {
      console.error('Failed to parse OpenAI response as JSON:', content);
      throw new OpenAIError('Invalid JSON response from AI service', 'INVALID_RESPONSE', 422);
    }

    // Validate the response structure
    const validationError = validateSummaryStructure(parsedResponse);
    if (validationError) {
      throw new OpenAIError(`Invalid response structure: ${validationError}`, 'INVALID_STRUCTURE', 422);
    }

    // Add metadata
    parsedResponse.title = parsedResponse.title || article.title || 'Untitled';
    parsedResponse.url = parsedResponse.url || article.sourceUrl || 'Unknown';

    return parsedResponse;

  } catch (error) {
    if (error instanceof OpenAIError) {
      throw error;
    }

    if (error.response) {
      const status = error.response.status;
      const message = error.response.data?.error?.message || 'Unknown OpenAI API error';
      
      if (status === 401) {
        throw new OpenAIError('Invalid OpenAI API key', 'INVALID_API_KEY', 401);
      } else if (status === 429) {
        throw new OpenAIError('OpenAI API rate limit exceeded', 'RATE_LIMITED', 429);
      } else if (status >= 500) {
        throw new OpenAIError('OpenAI API service unavailable', 'SERVICE_UNAVAILABLE', 502);
      } else {
        throw new OpenAIError(`OpenAI API error: ${message}`, 'API_ERROR', status);
      }
    }

    if (error.code === 'ECONNABORTED') {
      throw new OpenAIError('OpenAI API request timeout', 'TIMEOUT', 504);
    }

    throw new OpenAIError(`OpenAI request failed: ${error.message}`, 'REQUEST_FAILED', 502);
  }
}

/**
 * Validate the structure of the AI-generated summary
 * @param {object} summary - The parsed summary object
 * @returns {string|null} - Error message if invalid, null if valid
 */
function validateSummaryStructure(summary) {
  if (!summary || typeof summary !== 'object') {
    return 'Summary must be an object';
  }

  if (!summary.summary || typeof summary.summary !== 'object') {
    return 'Missing or invalid summary field';
  }

  const { mainIdeas, detailedNotes } = summary.summary;

  if (!Array.isArray(mainIdeas)) {
    return 'mainIdeas must be an array';
  }

  if (!Array.isArray(detailedNotes)) {
    return 'detailedNotes must be an array';
  }

  if (mainIdeas.length === 0) {
    return 'mainIdeas cannot be empty';
  }

  // Validate main ideas structure
  for (const [index, idea] of mainIdeas.entries()) {
    const error = validateSummaryItem(idea, `mainIdeas[${index}]`);
    if (error) return error;
  }

  // Validate detailed notes structure
  for (const [index, note] of detailedNotes.entries()) {
    const error = validateSummaryItem(note, `detailedNotes[${index}]`);
    if (error) return error;
  }

  return null;
}

/**
 * Validate a single summary item (main idea or detailed note)
 * @param {object} item - The summary item to validate
 * @param {string} path - Path for error reporting
 * @returns {string|null} - Error message if invalid, null if valid
 */
function validateSummaryItem(item, path) {
  if (!item || typeof item !== 'object') {
    return `${path} must be an object`;
  }

  if (!item.id || typeof item.id !== 'string') {
    return `${path}.id must be a non-empty string`;
  }

  if (!item.text || typeof item.text !== 'string') {
    return `${path}.text must be a non-empty string`;
  }

  if (!Array.isArray(item.citations)) {
    return `${path}.citations must be an array`;
  }

  // Validate citations
  for (const [citIndex, citation] of item.citations.entries()) {
    const citPath = `${path}.citations[${citIndex}]`;
    
    if (!citation || typeof citation !== 'object') {
      return `${citPath} must be an object`;
    }

    if (!citation.chunkId || typeof citation.chunkId !== 'string') {
      return `${citPath}.chunkId must be a non-empty string`;
    }

    if (!citation.quote || typeof citation.quote !== 'string') {
      return `${citPath}.quote must be a non-empty string`;
    }

    if (typeof citation.confidence !== 'number' || citation.confidence < 0 || citation.confidence > 1) {
      return `${citPath}.confidence must be a number between 0 and 1`;
    }

    // Validate quote length
    if (citation.quote.length < 10 || citation.quote.length > 200) {
      return `${citPath}.quote must be between 10 and 200 characters`;
    }
  }

  return null;
}

/**
 * Generate usage statistics from the OpenAI response
 * @param {object} response - Raw OpenAI API response
 * @returns {object} - Usage statistics
 */
function extractUsageStats(response) {
  const usage = response.data?.usage;
  if (!usage) return null;

  return {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens,
    model: response.data?.model || 'unknown'
  };
}

module.exports = {
  generateStructuredSummary,
  validateSummaryStructure,
  OpenAIError
};