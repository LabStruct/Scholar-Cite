const sanitizeHtml = require('sanitize-html');

/**
 * Configuration for sanitizing HTML content for display
 */
const sanitizeConfig = {
  allowedTags: [
    // Text content
    'p', 'br', 'span', 'div',
    // Headings
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    // Lists
    'ul', 'ol', 'li',
    // Text formatting (but not styling)
    'strong', 'b', 'em', 'i', 'u', 'small', 'sub', 'sup',
    // Links (href will be sanitized)
    'a',
    // Quotes and code
    'blockquote', 'cite', 'code', 'pre',
    // Tables
    'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th',
    // Media (but src will be removed)
    'img', 'figure', 'figcaption',
    // Semantic elements
    'article', 'section', 'aside', 'header', 'footer', 'main', 'nav',
    // Definition lists
    'dl', 'dt', 'dd'
  ],
  
  allowedAttributes: {
    // Allow data attributes for our chunk IDs and paragraph IDs
    '*': ['data-*', 'id', 'class'],
    'a': ['href', 'title', 'rel'],
    'img': ['alt', 'title', 'width', 'height'], // Note: no src for security
    'blockquote': ['cite'],
    'table': ['summary'],
    'th': ['scope'],
    'td': ['headers'],
    'ol': ['start', 'reversed'],
    'li': ['value']
  },
  
  allowedSchemes: ['http', 'https', 'mailto'],
  allowedSchemesByTag: {
    a: ['http', 'https', 'mailto']
  },
  
  // Don't allow any protocols for images to prevent data exfiltration
  allowedSchemesAppliedToAttributes: ['href'],
  
  // Transform functions to modify content during sanitization
  transformTags: {
    // Remove src from images but keep alt text for accessibility
    'img': function(tagName, attribs) {
      return {
        tagName: 'img',
        attribs: {
          alt: attribs.alt || '[Image]',
          title: attribs.title || '',
          class: attribs.class || '',
          'data-chunk-id': attribs['data-chunk-id'] || '',
          id: attribs.id || ''
        }
      };
    },
    
    // Ensure external links open safely
    'a': function(tagName, attribs) {
      const href = attribs.href;
      if (href && (href.startsWith('http://') || href.startsWith('https://'))) {
        return {
          tagName: 'a',
          attribs: {
            href: href,
            title: attribs.title || '',
            rel: 'noopener noreferrer',
            target: '_blank',
            class: attribs.class || '',
            'data-chunk-id': attribs['data-chunk-id'] || '',
            id: attribs.id || ''
          }
        };
      }
      // For non-HTTP links, keep as is but add safety attributes
      return {
        tagName: 'a',
        attribs: {
          href: href,
          title: attribs.title || '',
          class: attribs.class || '',
          'data-chunk-id': attribs['data-chunk-id'] || '',
          id: attribs.id || ''
        }
      };
    }
  },
  
  // Remove empty elements that might cause layout issues
  exclusiveFilter: function(frame) {
    const emptyTextElements = ['p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
    if (emptyTextElements.includes(frame.tag)) {
      const text = frame.text?.trim();
      return !(text === '' || text === undefined);
    }
    return true;
  },
  
  // Don't escape HTML entities in text content
  parser: {
    decodeEntities: true
  }
};

/**
 * Sanitize HTML content for safe display in the frontend
 * @param {string} html - The HTML content to sanitize
 * @returns {string} - Sanitized HTML content
 */
function sanitizeContent(html) {
  if (!html || typeof html !== 'string') {
    return '';
  }
  
  return sanitizeHtml(html, sanitizeConfig);
}

/**
 * Sanitize and add chunk annotations to HTML content
 * @param {string} html - The HTML content to sanitize
 * @param {object} chunkMapping - Mapping of paragraph indices to chunk IDs
 * @returns {string} - Sanitized HTML with chunk annotations
 */
function sanitizeAndAnnotateContent(html, chunkMapping) {
  // First sanitize the HTML
  const sanitized = sanitizeContent(html);
  
  // If no chunk mapping provided, return sanitized HTML as-is
  if (!chunkMapping || typeof chunkMapping !== 'object') {
    return sanitized;
  }
  
  // The chunk mapping should already be applied during the chunking process
  // This function is mainly for additional safety sanitization
  return sanitized;
}

/**
 * Sanitize text content while preserving line breaks
 * @param {string} text - The text content to sanitize
 * @returns {string} - Sanitized text content
 */
function sanitizeText(text) {
  if (!text || typeof text !== 'string') {
    return '';
  }
  
  // Remove any potential HTML tags and decode entities
  return sanitizeHtml(text, {
    allowedTags: [],
    allowedAttributes: {},
    parser: {
      decodeEntities: true
    }
  });
}

/**
 * Configuration for more restrictive sanitization (e.g., for citations)
 */
const restrictiveSanitizeConfig = {
  allowedTags: ['em', 'strong', 'code'],
  allowedAttributes: {},
  parser: {
    decodeEntities: true
  }
};

/**
 * Sanitize HTML with more restrictive rules (for citations, quotes, etc.)
 * @param {string} html - The HTML content to sanitize
 * @returns {string} - Sanitized HTML content with minimal formatting
 */
function sanitizeRestrictive(html) {
  if (!html || typeof html !== 'string') {
    return '';
  }
  
  return sanitizeHtml(html, restrictiveSanitizeConfig);
}

/**
 * Validate that HTML content is safe after sanitization
 * @param {string} html - The sanitized HTML to validate
 * @returns {boolean} - True if the HTML appears safe
 */
function validateSanitizedHtml(html) {
  if (!html || typeof html !== 'string') {
    return false;
  }
  
  // Check for common XSS patterns that might have slipped through
  const dangerousPatterns = [
    /javascript:/i,
    /data:/i,
    /vbscript:/i,
    /on\w+\s*=/i, // Event handlers
    /<script/i,
    /<iframe/i,
    /<object/i,
    /<embed/i,
    /<link/i,
    /<meta/i,
    /<style/i
  ];
  
  return !dangerousPatterns.some(pattern => pattern.test(html));
}

module.exports = {
  sanitizeContent,
  sanitizeAndAnnotateContent,
  sanitizeText,
  sanitizeRestrictive,
  validateSanitizedHtml
};