const { request } = require('undici');
const { JSDOM } = require('jsdom');
const { Readability } = require('@mozilla/readability');

class FetchError extends Error {
  constructor(message, code, statusCode = null) {
    super(message);
    this.name = 'FetchError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

/**
 * Fetches HTML content from a URL with proper headers and error handling
 * @param {string} url - The URL to fetch
 * @param {object} options - Optional fetch configuration
 * @returns {Promise<string>} - The HTML content
 */
async function fetchHTML(url, options = {}) {
  const {
    timeout = 15000,
    maxRedirects = 5,
    userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  } = options;

  const headers = {
    'User-Agent': userAgent,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br',
    'DNT': '1',
    'Connection': 'keep-alive',
    'Upgrade-Insecure-Requests': '1',
  };

  try {
    const response = await request(url, {
      method: 'GET',
      headers,
      maxRedirections: maxRedirects,
      headersTimeout: timeout,
      bodyTimeout: timeout,
    });

    if (response.statusCode >= 400) {
      throw new FetchError(
        `HTTP ${response.statusCode}: ${response.statusMessage}`,
        'FETCH_FAILED',
        response.statusCode
      );
    }

    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('text/html')) {
      throw new FetchError(
        `Expected HTML content, got: ${contentType}`,
        'INVALID_CONTENT_TYPE',
        415
      );
    }

    const body = await response.body.text();
    
    if (!body || body.length < 100) {
      throw new FetchError(
        'Response body is empty or too short',
        'CONTENT_TOO_SHORT',
        422
      );
    }

    return body;

  } catch (error) {
    if (error instanceof FetchError) {
      throw error;
    }

    if (error.code === 'ENOTFOUND') {
      throw new FetchError('Domain not found', 'DOMAIN_NOT_FOUND', 404);
    }

    if (error.code === 'ECONNREFUSED') {
      throw new FetchError('Connection refused', 'CONNECTION_REFUSED', 502);
    }

    if (error.code === 'ETIMEDOUT' || error.message.includes('timeout')) {
      throw new FetchError('Request timed out', 'TIMEOUT', 504);
    }

    throw new FetchError(
      `Network error: ${error.message}`,
      'NETWORK_ERROR',
      502
    );
  }
}

/**
 * Extracts article content from HTML using Readability
 * @param {string} html - The HTML content
 * @param {string} url - The source URL for resolving relative links
 * @returns {object} - Extracted article data
 */
function extractArticle(html, url) {
  try {
    const dom = new JSDOM(html, { url });
    const document = dom.window.document;

    // Try Readability first
    const reader = new Readability(document);
    const article = reader.parse();

    if (article && article.textContent && article.textContent.length > 100) {
      return {
        title: article.title || extractTitleFallback(document),
        byline: article.byline || extractBylineFallback(document),
        contentHtml: article.content,
        contentText: article.textContent,
        sourceUrl: url,
        meta: {
          lang: document.documentElement.lang || 'en',
          siteName: extractSiteName(document),
          canonical: extractCanonicalUrl(document) || url
        }
      };
    }

    // Readability failed, try fallback extraction
    return extractWithFallback(document, url);

  } catch (error) {
    throw new FetchError(
      `Content extraction failed: ${error.message}`,
      'EXTRACTION_FAILED',
      422
    );
  }
}

/**
 * Fallback extraction using heuristic selectors
 */
function extractWithFallback(document, url) {
  const contentSelectors = [
    'article',
    'main', 
    '[role="main"]',
    '.content',
    '.post-content',
    '.article-content',
    '.entry-content',
    '.page-content',
    '.post-body',
    '.article-body'
  ];

  let contentElement = null;
  for (const selector of contentSelectors) {
    contentElement = document.querySelector(selector);
    if (contentElement) break;
  }

  if (!contentElement) {
    // Last resort: use body but exclude common noise
    contentElement = document.body;
    const excludeSelectors = [
      'nav', 'header', 'footer', 'aside',
      '.nav', '.navigation', '.menu',
      '.ad', '.ads', '.advertisement', '.sidebar',
      '.comments', '.comment-section',
      'script', 'style', 'noscript'
    ];

    const clone = contentElement.cloneNode(true);
    excludeSelectors.forEach(selector => {
      const elements = clone.querySelectorAll(selector);
      elements.forEach(el => el.remove());
    });
    contentElement = clone;
  }

  const contentText = contentElement.textContent || contentElement.innerText || '';
  
  if (contentText.length < 100) {
    throw new FetchError(
      'Insufficient content found after extraction',
      'CONTENT_TOO_SHORT',
      422
    );
  }

  return {
    title: extractTitleFallback(document),
    byline: extractBylineFallback(document),
    contentHtml: contentElement.innerHTML,
    contentText: contentText.trim(),
    sourceUrl: url,
    meta: {
      lang: document.documentElement.lang || 'en',
      siteName: extractSiteName(document),
      canonical: extractCanonicalUrl(document) || url
    }
  };
}

/**
 * Extract page title with fallbacks
 */
function extractTitleFallback(document) {
  return document.title ||
         document.querySelector('meta[property="og:title"]')?.content ||
         document.querySelector('meta[name="twitter:title"]')?.content ||
         document.querySelector('h1')?.textContent ||
         'Untitled';
}

/**
 * Extract byline/author with fallbacks
 */
function extractBylineFallback(document) {
  return document.querySelector('meta[name="author"]')?.content ||
         document.querySelector('meta[property="article:author"]')?.content ||
         document.querySelector('.byline')?.textContent ||
         document.querySelector('.author')?.textContent ||
         null;
}

/**
 * Extract site name
 */
function extractSiteName(document) {
  return document.querySelector('meta[property="og:site_name"]')?.content ||
         document.querySelector('meta[name="application-name"]')?.content ||
         extractDomainFromUrl(document.location?.href);
}

/**
 * Extract canonical URL
 */
function extractCanonicalUrl(document) {
  return document.querySelector('link[rel="canonical"]')?.href ||
         document.querySelector('meta[property="og:url"]')?.content;
}

/**
 * Extract domain from URL
 */
function extractDomainFromUrl(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return null;
  }
}

module.exports = {
  fetchHTML,
  extractArticle,
  FetchError
};