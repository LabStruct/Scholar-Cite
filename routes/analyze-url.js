const { z } = require('zod');
const { fetchHTML, extractArticle, FetchError } = require('../lib/fetchAndExtract');
const { processContentForChunking } = require('../lib/chunking');
const { generateStructuredSummary, OpenAIError } = require('../lib/openai');
const { mapAllCitationsToOffsets, buildChunkLookup, generateCitationStats } = require('../lib/citationMap');
const { sanitizeContent, validateSanitizedHtml } = require('../lib/sanitize');

// Request validation schema
const analyzeUrlSchema = z.object({
  url: z.string().url('Invalid URL format'),
  options: z.object({
    maxChars: z.number().min(1000).max(20000).optional(),
    language: z.string().optional()
  }).optional()
});

/**
 * Analyze a URL and generate a structured summary with citations
 * POST /analyze-url
 */
async function analyzeUrl(req, res) {
  const startTime = Date.now();
  
  try {
    // Validate request
    const validationResult = analyzeUrlSchema.safeParse(req.body);
    if (!validationResult.success) {
      return res.status(400).json({
        error: 'Invalid request',
        code: 'INVALID_REQUEST',
        details: validationResult.error.errors
      });
    }

    const { url, options = {} } = validationResult.data;
    const { maxChars = 8000, language } = options;

    console.log(`[${new Date().toISOString()}] Processing URL: ${url}`);

    // Step 1: Fetch and extract content
    console.log('Step 1: Fetching content...');
    const html = await fetchHTML(url);
    const article = await extractArticle(html, url);
    
    if (!article.contentText || article.contentText.length < 100) {
      return res.status(422).json({
        error: 'Insufficient content found',
        code: 'CONTENT_TOO_SHORT',
        details: `Content length: ${article.contentText?.length || 0} characters`
      });
    }

    // Step 2: Process content into chunks
    console.log('Step 2: Processing content into chunks...');
    const chunkingResult = processContentForChunking(article, {
      maxCharsPerChunk: 1000,
      maxTotalChars: maxChars
    });

    if (chunkingResult.chunks.length === 0) {
      return res.status(422).json({
        error: 'No content chunks could be created',
        code: 'CHUNKING_FAILED'
      });
    }

    // Step 3: Generate AI summary with citations
    console.log('Step 3: Generating AI summary...');
    const aiSummary = await generateStructuredSummary(
      article, 
      chunkingResult.chunks,
      { language }
    );

    // Step 4: Map citations to source text offsets
    console.log('Step 4: Mapping citations to offsets...');
    const enhancedSummary = mapAllCitationsToOffsets(aiSummary, chunkingResult);

    // Step 5: Sanitize and prepare content for frontend
    console.log('Step 5: Sanitizing content...');
    const sanitizedHtml = sanitizeContent(chunkingResult.annotatedHtml);
    
    if (!validateSanitizedHtml(sanitizedHtml)) {
      console.error('HTML sanitization failed validation');
      return res.status(500).json({
        error: 'Content sanitization failed',
        code: 'SANITIZATION_FAILED'
      });
    }

    // Step 6: Build response
    const chunkLookup = buildChunkLookup(chunkingResult);
    const citationStats = generateCitationStats(enhancedSummary);
    
    const processingTime = Date.now() - startTime;
    
    console.log(`[${new Date().toISOString()}] Completed in ${processingTime}ms - Citations: ${citationStats.totalCitations}, Success rate: ${(citationStats.mappingSuccessRate * 100).toFixed(1)}%`);

    const response = {
      meta: {
        title: article.title,
        url: article.sourceUrl,
        byline: article.byline,
        siteName: article.meta.siteName,
        lang: article.meta.lang,
        canonical: article.meta.canonical,
        truncated: chunkingResult.truncated,
        processingTimeMs: processingTime,
        stats: {
          contentLength: article.contentText.length,
          chunksCreated: chunkingResult.chunks.length,
          totalChars: chunkingResult.totalChars,
          ...citationStats
        }
      },
      summary: enhancedSummary.summary,
      content: {
        chunks: chunkLookup.chunks,
        html: sanitizedHtml,
        paragraphIndexByChunkId: chunkLookup.paragraphIndexByChunkId
      }
    };

    res.json(response);

  } catch (error) {
    const processingTime = Date.now() - startTime;
    console.error(`[${new Date().toISOString()}] Analysis failed after ${processingTime}ms:`, error);

    // Handle specific error types
    if (error instanceof FetchError) {
      return res.status(error.statusCode || 502).json({
        error: error.message,
        code: error.code,
        processingTimeMs: processingTime
      });
    }

    if (error instanceof OpenAIError) {
      return res.status(error.statusCode || 500).json({
        error: error.message,
        code: error.code,
        processingTimeMs: processingTime
      });
    }

    if (error.name === 'ZodError') {
      return res.status(400).json({
        error: 'Validation error',
        code: 'VALIDATION_ERROR',
        details: error.errors,
        processingTimeMs: processingTime
      });
    }

    // Generic server error
    res.status(500).json({
      error: process.env.NODE_ENV === 'development' ? error.message : 'Internal server error',
      code: 'INTERNAL_ERROR',
      processingTimeMs: processingTime
    });
  }
}

/**
 * Get analysis status/health check
 * GET /analyze-url/health  
 */
function getAnalysisHealth(req, res) {
  res.json({
    status: 'OK',
    service: 'URL Analysis Service',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    features: {
      webScraping: true,
      aiSummary: !!process.env.OPENAI_API_KEY,
      citations: true,
      sanitization: true
    }
  });
}

module.exports = {
  analyzeUrl,
  getAnalysisHealth
};