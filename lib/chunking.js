const { JSDOM } = require('jsdom');

/**
 * Normalize text for consistent processing
 * @param {string} text - The text to normalize
 * @returns {string} - Normalized text
 */
function normalizeText(text) {
  if (!text) return '';
  
  return text
    .toLowerCase()
    .replace(/\s+/g, ' ')  // Collapse whitespace
    .replace(/[\u00A0\u2000-\u200B\u2028\u2029]/g, ' ')  // Replace various unicode spaces
    .replace(/[^\w\s.,!?;:()-]/g, '')  // Remove special chars but keep basic punctuation
    .trim();
}

/**
 * Split HTML content into paragraphs, preferring block-level elements
 * @param {string} contentHtml - The HTML content
 * @param {string} contentText - Fallback plain text content
 * @returns {Array} - Array of paragraph objects
 */
function splitIntoParagraphs(contentHtml, contentText) {
  const paragraphs = [];
  
  try {
    // Parse HTML and extract paragraph-level content
    const dom = new JSDOM(contentHtml);
    const document = dom.window.document;
    
    // Block-level elements that should be treated as paragraphs
    const blockSelectors = [
      'p', 'div', 'article', 'section', 'header', 'main',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'blockquote', 'pre', 'li', 'dd', 'dt'
    ];
    
    const blocks = document.querySelectorAll(blockSelectors.join(', '));
    
    let index = 0;
    for (const block of blocks) {
      const text = block.textContent || block.innerText || '';
      const cleanText = text.trim();
      
      // Skip very short paragraphs (likely navigation, buttons, etc.)
      if (cleanText.length < 20) continue;
      
      paragraphs.push({
        index: index++,
        text: cleanText,
        html: block.outerHTML,
        tag: block.tagName.toLowerCase(),
        length: cleanText.length
      });
    }
    
    // If we didn't extract enough meaningful paragraphs, fall back to text splitting
    if (paragraphs.length < 3) {
      return splitTextIntoParagraphs(contentText);
    }
    
    return paragraphs;
    
  } catch (error) {
    console.warn('HTML paragraph splitting failed, falling back to text splitting:', error.message);
    return splitTextIntoParagraphs(contentText);
  }
}

/**
 * Fallback text splitting by double line breaks
 * @param {string} text - The plain text content
 * @returns {Array} - Array of paragraph objects
 */
function splitTextIntoParagraphs(text) {
  if (!text) return [];
  
  const paragraphs = [];
  const textParagraphs = text.split(/\n\s*\n/);
  
  let index = 0;
  for (const para of textParagraphs) {
    const cleanText = para.trim();
    
    // Skip very short paragraphs
    if (cleanText.length < 20) continue;
    
    paragraphs.push({
      index: index++,
      text: cleanText,
      html: `<p>${cleanText}</p>`,
      tag: 'p',
      length: cleanText.length
    });
  }
  
  return paragraphs;
}

/**
 * Build content chunks from paragraphs for AI processing
 * @param {Array} paragraphs - Array of paragraph objects
 * @param {number} maxCharsPerChunk - Maximum characters per chunk
 * @param {number} maxTotalChars - Maximum total characters across all chunks
 * @returns {object} - Chunking result with chunks, metadata, and mappings
 */
function buildChunks(paragraphs, maxCharsPerChunk = 1000, maxTotalChars = 8000) {
  const chunks = [];
  const paragraphToChunkMap = {};
  
  let currentChunk = {
    chunkId: 'c001',
    text: '',
    paragraphs: [],
    length: 0
  };
  
  let chunkIndex = 1;
  let totalChars = 0;
  let truncated = false;
  
  for (const paragraph of paragraphs) {
    // Stop if we've reached the total character limit
    if (totalChars >= maxTotalChars) {
      truncated = true;
      break;
    }
    
    const paraText = paragraph.text;
    const paraLength = paraText.length;
    
    // If adding this paragraph would exceed chunk size, finalize current chunk
    if (currentChunk.length > 0 && 
        (currentChunk.length + paraLength > maxCharsPerChunk)) {
      
      chunks.push(currentChunk);
      
      // Start new chunk
      chunkIndex++;
      currentChunk = {
        chunkId: `c${chunkIndex.toString().padStart(3, '0')}`,
        text: '',
        paragraphs: [],
        length: 0
      };
    }
    
    // Add paragraph to current chunk
    currentChunk.text += (currentChunk.text ? '\n\n' : '') + paraText;
    currentChunk.paragraphs.push(paragraph.index);
    currentChunk.length += paraLength;
    
    // Map paragraph index to chunk ID
    paragraphToChunkMap[paragraph.index] = currentChunk.chunkId;
    
    totalChars += paraLength;
  }
  
  // Don't forget the last chunk
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }
  
  return {
    chunks: chunks.map(chunk => ({
      chunkId: chunk.chunkId,
      text: chunk.text,
      length: chunk.length
    })),
    totalChars,
    truncated,
    limits: {
      maxCharsPerChunk,
      maxTotalChars,
      actualChunks: chunks.length
    },
    paragraphToChunkMap
  };
}

/**
 * Reconstruct HTML with chunk annotations for frontend display
 * @param {Array} paragraphs - Original paragraphs
 * @param {object} paragraphToChunkMap - Mapping from paragraph index to chunk ID
 * @returns {string} - Annotated HTML
 */
function buildAnnotatedHtml(paragraphs, paragraphToChunkMap) {
  let html = '';
  
  for (const paragraph of paragraphs) {
    const chunkId = paragraphToChunkMap[paragraph.index];
    
    if (chunkId) {
      // Add chunk ID as data attribute for frontend interaction
      const annotatedHtml = paragraph.html.replace(
        /^<(\w+)/,
        `<$1 data-chunk-id="${chunkId}" id="para-${paragraph.index}"`
      );
      html += annotatedHtml + '\n';
    } else {
      // Paragraph was truncated, include it but mark as non-interactive
      const annotatedHtml = paragraph.html.replace(
        /^<(\w+)/,
        `<$1 class="truncated" id="para-${paragraph.index}"`
      );
      html += annotatedHtml + '\n';
    }
  }
  
  return html;
}

/**
 * Main function to process content into chunks
 * @param {object} article - Article object from extraction
 * @param {object} options - Processing options
 * @returns {object} - Complete chunking result
 */
function processContentForChunking(article, options = {}) {
  const {
    maxCharsPerChunk = 1000,
    maxTotalChars = 8000
  } = options;
  
  // Split content into paragraphs
  const paragraphs = splitIntoParagraphs(article.contentHtml, article.contentText);
  
  if (paragraphs.length === 0) {
    throw new Error('No paragraphs could be extracted from content');
  }
  
  // Build chunks for AI processing
  const chunkingResult = buildChunks(paragraphs, maxCharsPerChunk, maxTotalChars);
  
  // Build annotated HTML for frontend display
  const annotatedHtml = buildAnnotatedHtml(paragraphs, chunkingResult.paragraphToChunkMap);
  
  return {
    ...chunkingResult,
    paragraphs,
    annotatedHtml
  };
}

module.exports = {
  normalizeText,
  splitIntoParagraphs,
  buildChunks,
  buildAnnotatedHtml,
  processContentForChunking
};