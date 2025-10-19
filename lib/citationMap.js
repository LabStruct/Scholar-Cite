const { normalizeText } = require('./chunking');

/**
 * Calculate Jaccard similarity between two sets of tokens
 * @param {Set} set1 - First set of tokens
 * @param {Set} set2 - Second set of tokens
 * @returns {number} - Jaccard similarity (0-1)
 */
function jaccardSimilarity(set1, set2) {
  const intersection = new Set([...set1].filter(x => set2.has(x)));
  const union = new Set([...set1, ...set2]);
  
  return union.size === 0 ? 0 : intersection.size / union.size;
}

/**
 * Tokenize text into words
 * @param {string} text - Text to tokenize
 * @returns {Set} - Set of tokens
 */
function tokenize(text) {
  return new Set(
    text.toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(token => token.length > 2)
  );
}

/**
 * Find exact match of quote in chunk text
 * @param {string} quote - The quote to find
 * @param {string} chunkText - The chunk text to search in
 * @returns {object|null} - Match result with start/end offsets, or null if not found
 */
function findExactMatch(quote, chunkText) {
  // First try direct string matching
  const exactIndex = chunkText.indexOf(quote);
  if (exactIndex !== -1) {
    return {
      start: exactIndex,
      end: exactIndex + quote.length,
      confidence: 1.0
    };
  }

  // Try case-insensitive matching
  const lowerChunk = chunkText.toLowerCase();
  const lowerQuote = quote.toLowerCase();
  const caseInsensitiveIndex = lowerChunk.indexOf(lowerQuote);
  
  if (caseInsensitiveIndex !== -1) {
    return {
      start: caseInsensitiveIndex,
      end: caseInsensitiveIndex + quote.length,
      confidence: 0.9
    };
  }

  return null;
}

/**
 * Find fuzzy match of quote in chunk text using sliding window
 * @param {string} quote - The quote to find
 * @param {string} chunkText - The chunk text to search in
 * @param {number} minSimilarity - Minimum similarity threshold (0-1)
 * @returns {object|null} - Best match result, or null if no good match found
 */
function findFuzzyMatch(quote, chunkText, minSimilarity = 0.4) {
  const quoteTokens = tokenize(quote);
  const quoteLength = quote.length;
  
  // Use a sliding window approach
  const windowSize = Math.max(quoteLength, Math.min(quoteLength * 2, 200));
  const step = Math.max(10, Math.floor(windowSize * 0.1));
  
  let bestMatch = null;
  let bestScore = 0;
  
  for (let i = 0; i <= chunkText.length - windowSize; i += step) {
    const window = chunkText.slice(i, i + windowSize);
    const windowTokens = tokenize(window);
    
    const similarity = jaccardSimilarity(quoteTokens, windowTokens);
    
    if (similarity > bestScore && similarity >= minSimilarity) {
      bestScore = similarity;
      
      // Try to find the best substring within this window
      const subMatch = findBestSubstring(quote, window);
      
      bestMatch = {
        start: i + (subMatch ? subMatch.start : 0),
        end: i + (subMatch ? subMatch.end : windowSize),
        confidence: similarity * 0.8  // Reduce confidence for fuzzy matches
      };
    }
  }
  
  return bestMatch;
}

/**
 * Find the best matching substring within a window
 * @param {string} quote - The quote to match
 * @param {string} window - The window to search in
 * @returns {object|null} - Best substring match
 */
function findBestSubstring(quote, window) {
  const quoteTokens = tokenize(quote);
  const quoteWords = quote.split(/\s+/);
  
  // Try to find the longest sequence of quote words in the window
  let bestStart = 0;
  let bestEnd = window.length;
  let bestCount = 0;
  
  for (const word of quoteWords) {
    if (word.length < 3) continue;
    
    const wordIndex = window.toLowerCase().indexOf(word.toLowerCase());
    if (wordIndex !== -1) {
      bestCount++;
      if (bestCount === 1) {
        bestStart = wordIndex;
      }
      bestEnd = Math.max(bestEnd, wordIndex + word.length);
    }
  }
  
  if (bestCount > 0) {
    return { start: bestStart, end: bestEnd };
  }
  
  return null;
}

/**
 * Map a single citation to its offset in the chunk
 * @param {object} citation - Citation object with chunkId and quote
 * @param {object} chunkMap - Map of chunkId to chunk text
 * @returns {object} - Citation with added offset information
 */
function mapCitationToOffset(citation, chunkMap) {
  const { chunkId, quote, confidence: originalConfidence } = citation;
  const chunkText = chunkMap[chunkId];
  
  if (!chunkText) {
    return {
      ...citation,
      error: 'Chunk not found'
    };
  }
  
  // Try exact match first
  let match = findExactMatch(quote, chunkText);
  
  // If no exact match, try fuzzy matching
  if (!match) {
    match = findFuzzyMatch(quote, chunkText);
  }
  
  if (match) {
    return {
      ...citation,
      start: match.start,
      end: match.end,
      confidence: Math.min(originalConfidence || 1, match.confidence)
    };
  }
  
  // No match found, return original citation without offsets
  return {
    ...citation,
    confidence: Math.max(0, (originalConfidence || 1) - 0.3)  // Reduce confidence
  };
}

/**
 * Process all citations in a summary item
 * @param {object} summaryItem - Summary item with citations
 * @param {object} chunkMap - Map of chunkId to chunk text
 * @returns {object} - Summary item with mapped citations
 */
function processSummaryItemCitations(summaryItem, chunkMap) {
  if (!summaryItem.citations || summaryItem.citations.length === 0) {
    return summaryItem;
  }
  
  const mappedCitations = summaryItem.citations.map(citation => 
    mapCitationToOffset(citation, chunkMap)
  );
  
  // Sort citations by confidence, keeping only the best ones
  const sortedCitations = mappedCitations
    .sort((a, b) => (b.confidence || 0) - (a.confidence || 0))
    .slice(0, 3);  // Keep top 3 citations per summary item
  
  return {
    ...summaryItem,
    citations: sortedCitations
  };
}

/**
 * Map all citations in an AI-generated summary to source text offsets
 * @param {object} aiSummary - AI summary with mainIdeas and detailedNotes
 * @param {object} chunkingResult - Result from content chunking
 * @returns {object} - Enhanced summary with citation mappings
 */
function mapAllCitationsToOffsets(aiSummary, chunkingResult) {
  // Create chunk map for quick lookup
  const chunkMap = {};
  chunkingResult.chunks.forEach(chunk => {
    chunkMap[chunk.chunkId] = chunk.text;
  });
  
  const enhancedSummary = {
    title: aiSummary.title,
    url: aiSummary.url,
    summary: {
      mainIdeas: aiSummary.summary.mainIdeas.map(item =>
        processSummaryItemCitations(item, chunkMap)
      ),
      detailedNotes: aiSummary.summary.detailedNotes.map(item =>
        processSummaryItemCitations(item, chunkMap)
      )
    }
  };
  
  return enhancedSummary;
}

/**
 * Build chunk lookup information for frontend
 * @param {object} chunkingResult - Result from content chunking
 * @returns {object} - Frontend-ready chunk information
 */
function buildChunkLookup(chunkingResult) {
  const chunkToParagraphMap = {};
  
  // Reverse the paragraph-to-chunk mapping
  Object.entries(chunkingResult.paragraphToChunkMap).forEach(([paragraphIndex, chunkId]) => {
    if (!chunkToParagraphMap[chunkId]) {
      chunkToParagraphMap[chunkId] = [];
    }
    chunkToParagraphMap[chunkId].push(parseInt(paragraphIndex));
  });
  
  return {
    chunks: chunkingResult.chunks.map(chunk => ({
      chunkId: chunk.chunkId,
      text: chunk.text,
      length: chunk.length,
      paragraphs: chunkToParagraphMap[chunk.chunkId] || []
    })),
    paragraphIndexByChunkId: chunkingResult.paragraphToChunkMap
  };
}

/**
 * Generate citation statistics for debugging/monitoring
 * @param {object} enhancedSummary - Summary with mapped citations
 * @returns {object} - Citation statistics
 */
function generateCitationStats(enhancedSummary) {
  const allCitations = [
    ...enhancedSummary.summary.mainIdeas.flatMap(item => item.citations || []),
    ...enhancedSummary.summary.detailedNotes.flatMap(item => item.citations || [])
  ];
  
  const withOffsets = allCitations.filter(c => typeof c.start === 'number');
  const highConfidence = allCitations.filter(c => (c.confidence || 0) > 0.7);
  
  return {
    totalCitations: allCitations.length,
    citationsWithOffsets: withOffsets.length,
    highConfidenceCitations: highConfidence.length,
    mappingSuccessRate: allCitations.length > 0 ? withOffsets.length / allCitations.length : 0,
    averageConfidence: allCitations.length > 0 ? 
      allCitations.reduce((sum, c) => sum + (c.confidence || 0), 0) / allCitations.length : 0
  };
}

module.exports = {
  mapCitationToOffset,
  mapAllCitationsToOffsets,
  buildChunkLookup,
  generateCitationStats
};