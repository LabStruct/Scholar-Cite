/**
 * Research page functionality
 * Handles URL analysis, result rendering, and interactive citations
 */

// State management
let currentAnalysis = null;
let currentHighlights = new Set();
let chunkElementMap = new Map();
let abortController = null;

// DOM elements
const urlForm = document.getElementById('urlForm');
const urlInput = document.getElementById('urlInput');
const analyzeBtn = document.getElementById('analyzeBtn');
const errorMessage = document.getElementById('errorMessage');
const loadingSkeleton = document.getElementById('loadingSkeleton');
const resultsContainer = document.getElementById('resultsContainer');

// URL validation regex
const urlRegex = /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&//=]*)$/;

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    initializeResearchPage();
});

/**
 * Initialize the research page
 */
function initializeResearchPage() {
    // Set up form submission
    urlForm.addEventListener('submit', handleFormSubmit);
    
    // Set up URL input validation
    urlInput.addEventListener('input', validateUrlInput);
    
    // Set up paste detection for better UX
    urlInput.addEventListener('paste', function(e) {
        setTimeout(() => validateUrlInput(), 100);
    });
    
    // Clear any previous state
    clearPreviousResults();
}

/**
 * Handle form submission
 */
async function handleFormSubmit(e) {
    e.preventDefault();
    
    const url = urlInput.value.trim();
    
    if (!validateUrl(url)) {
        showError('Please enter a valid URL (must start with http:// or https://)');
        return;
    }
    
    await analyzeUrl(url);
}

/**
 * Validate URL input and update UI
 */
function validateUrlInput() {
    const url = urlInput.value.trim();
    const isValid = url === '' || validateUrl(url);
    
    // Update button state
    analyzeBtn.disabled = !isValid || url === '';
    
    // Clear error if input is valid
    if (isValid) {
        hideError();
    }
}

/**
 * Validate URL format
 */
function validateUrl(url) {
    return urlRegex.test(url);
}

/**
 * Analyze the provided URL
 */
async function analyzeUrl(url) {
    try {
        // Update UI for loading state
        setLoadingState(true);
        clearPreviousResults();
        hideError();
        
        // Create abort controller for cancellation
        abortController = new AbortController();
        
        // Make API request
        const response = await fetch('/analyze-url', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url }),
            signal: abortController.signal
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
        }
        
        const analysisResult = await response.json();
        
        // Store result and render
        currentAnalysis = analysisResult;
        renderResults(analysisResult);
        
    } catch (error) {
        if (error.name === 'AbortError') {
            console.log('Analysis was cancelled');
            return;
        }
        
        console.error('Analysis error:', error);
        showError(getErrorMessage(error));
        
    } finally {
        setLoadingState(false);
        abortController = null;
    }
}

/**
 * Set loading state
 */
function setLoadingState(isLoading) {
    if (isLoading) {
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = '<span class="btn-text">Analyzing...</span>';
        analyzeBtn.classList.add('neu-pressed');
        loadingSkeleton.classList.add('visible');
        resultsContainer.style.display = 'none';
    } else {
        analyzeBtn.disabled = false;
        analyzeBtn.innerHTML = '<span class="btn-text">Analyze</span>';
        analyzeBtn.classList.remove('neu-pressed');
        loadingSkeleton.classList.remove('visible');
    }
}

/**
 * Render analysis results
 */
function renderResults(result) {
    // Show results container
    resultsContainer.style.display = 'block';
    
    // Render statistics
    renderStats(result.meta);
    
    // Render summary sections
    renderMainIdeas(result.summary.mainIdeas);
    renderDetailedNotes(result.summary.detailedNotes);
    
    // Render source content
    renderSourceContent(result);
    
    // Build chunk element map for citations
    buildChunkElementMap();
    
    // Set up citation interactions
    setupCitationInteractions();
    
    // Scroll to results
    setTimeout(() => {
        document.getElementById('resultsContainer').scrollIntoView({
            behavior: 'smooth',
            block: 'start'
        });
    }, 100);
}

/**
 * Render statistics bar
 */
function renderStats(meta) {
    document.getElementById('statProcessingTime').textContent = `${(meta.processingTimeMs / 1000).toFixed(1)}s`;
    document.getElementById('statCitations').textContent = meta.stats.totalCitations || '0';
    document.getElementById('statConfidence').textContent = 
        meta.stats.averageConfidence ? `${(meta.stats.averageConfidence * 100).toFixed(0)}%` : 'N/A';
}

/**
 * Render main ideas
 */
function renderMainIdeas(mainIdeas) {
    const container = document.getElementById('mainIdeasList');
    container.innerHTML = '';
    
    mainIdeas.forEach((idea, index) => {
        const ideaElement = createSummaryItem(idea, 'idea', index);
        container.appendChild(ideaElement);
    });
}

/**
 * Render detailed notes
 */
function renderDetailedNotes(detailedNotes) {
    const container = document.getElementById('detailedNotesList');
    container.innerHTML = '';
    
    detailedNotes.forEach((note, index) => {
        const noteElement = createSummaryItem(note, 'note', index);
        container.appendChild(noteElement);
    });
}

/**
 * Create a summary item element (idea or note)
 */
function createSummaryItem(item, type, index) {
    const element = document.createElement('div');
    element.className = `${type}-item neu-surface`;
    element.setAttribute('data-item-id', item.id);
    
    // Create item text
    const textElement = document.createElement('div');
    textElement.className = 'item-text';
    textElement.textContent = item.text;
    
    // Create citations
    const citationsElement = document.createElement('div');
    citationsElement.className = 'citations';
    
    if (item.citations && item.citations.length > 0) {
        item.citations.forEach(citation => {
            const chip = createCitationChip(citation);
            citationsElement.appendChild(chip);
        });
    }
    
    element.appendChild(textElement);
    element.appendChild(citationsElement);
    
    return element;
}

/**
 * Create a citation chip
 */
function createCitationChip(citation) {
    const chip = document.createElement('span');
    chip.className = `chip citation-chip ${getConfidenceClass(citation.confidence)}`;
    chip.textContent = citation.quote.length > 50 
        ? citation.quote.substring(0, 50) + '...' 
        : citation.quote;
    
    chip.setAttribute('data-chunk-id', citation.chunkId);
    chip.setAttribute('data-quote', citation.quote);
    chip.setAttribute('data-confidence', citation.confidence);
    
    if (typeof citation.start === 'number' && typeof citation.end === 'number') {
        chip.setAttribute('data-start', citation.start);
        chip.setAttribute('data-end', citation.end);
    }
    
    chip.title = `Confidence: ${(citation.confidence * 100).toFixed(0)}% | Click to pin highlight`;
    
    return chip;
}

/**
 * Get CSS class for confidence level
 */
function getConfidenceClass(confidence) {
    if (confidence >= 0.8) return 'chip-high';
    if (confidence >= 0.5) return 'chip-medium';
    return 'chip-low';
}

/**
 * Render source content
 */
function renderSourceContent(result) {
    const sourceMeta = document.getElementById('sourceMeta');
    const sourceText = document.getElementById('sourceText');
    
    // Render metadata
    sourceMeta.innerHTML = `
        <div class="source-title">${escapeHtml(result.meta.title)}</div>
        <div class="source-url">${escapeHtml(result.meta.url)}</div>
    `;
    
    // Render content with chunk annotations
    sourceText.innerHTML = result.content.html;
}

/**
 * Build map of chunk IDs to DOM elements
 */
function buildChunkElementMap() {
    chunkElementMap.clear();
    
    const chunkedElements = document.querySelectorAll('[data-chunk-id]');
    chunkedElements.forEach(element => {
        const chunkId = element.getAttribute('data-chunk-id');
        if (chunkId) {
            chunkElementMap.set(chunkId, element);
        }
    });
}

/**
 * Set up citation interaction handlers
 */
function setupCitationInteractions() {
    const citationChips = document.querySelectorAll('.citation-chip');
    
    citationChips.forEach(chip => {
        // Hover to highlight
        chip.addEventListener('mouseenter', debounce((e) => {
            highlightCitation(e.target);
        }, 150));
        
        chip.addEventListener('mouseleave', debounce(() => {
            clearTemporaryHighlights();
        }, 150));
        
        // Click to pin highlight
        chip.addEventListener('click', (e) => {
            const isPinned = e.target.classList.contains('pinned');
            
            if (isPinned) {
                unpinHighlight(e.target);
            } else {
                pinHighlight(e.target);
            }
        });
        
        // Keyboard support
        chip.setAttribute('tabindex', '0');
        chip.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.target.click();
            } else if (e.key === 'Escape') {
                clearAllHighlights();
            }
        });
    });
}

/**
 * Highlight a citation in the source text
 */
function highlightCitation(chip) {
    const chunkId = chip.getAttribute('data-chunk-id');
    const quote = chip.getAttribute('data-quote');
    const start = chip.getAttribute('data-start');
    const end = chip.getAttribute('data-end');
    
    const targetElement = chunkElementMap.get(chunkId);
    if (!targetElement) return;
    
    // Scroll to element
    targetElement.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
    });
    
    // Highlight specific text if offsets available
    if (start !== null && end !== null) {
        highlightTextRange(targetElement, parseInt(start), parseInt(end));
    } else {
        // Highlight entire paragraph
        highlightEntireParagraph(targetElement);
    }
}

/**
 * Highlight specific text range within an element
 */
function highlightTextRange(element, start, end) {
    const textContent = element.textContent;
    if (start >= textContent.length) return;
    
    // Clear existing highlights
    clearHighlightsInElement(element);
    
    // Create highlight span
    const beforeText = textContent.substring(0, start);
    const highlightText = textContent.substring(start, end);
    const afterText = textContent.substring(end);
    
    const highlightSpan = document.createElement('span');
    highlightSpan.className = 'citation-highlight';
    highlightSpan.textContent = highlightText;
    
    element.innerHTML = '';
    if (beforeText) element.appendChild(document.createTextNode(beforeText));
    element.appendChild(highlightSpan);
    if (afterText) element.appendChild(document.createTextNode(afterText));
    
    currentHighlights.add(element);
}

/**
 * Highlight entire paragraph
 */
function highlightEntireParagraph(element) {
    element.classList.add('paragraph-highlight');
    currentHighlights.add(element);
}

/**
 * Clear highlights in a specific element
 */
function clearHighlightsInElement(element) {
    // Remove highlight spans
    const highlights = element.querySelectorAll('.citation-highlight');
    highlights.forEach(span => {
        const parent = span.parentNode;
        parent.replaceChild(document.createTextNode(span.textContent), span);
        parent.normalize();
    });
    
    // Remove paragraph highlights
    element.classList.remove('paragraph-highlight');
    currentHighlights.delete(element);
}

/**
 * Clear temporary highlights (on mouse leave)
 */
function clearTemporaryHighlights() {
    currentHighlights.forEach(element => {
        const pinnedChips = document.querySelectorAll('.citation-chip.pinned');
        const isPinned = Array.from(pinnedChips).some(chip => {
            return chunkElementMap.get(chip.getAttribute('data-chunk-id')) === element;
        });
        
        if (!isPinned) {
            clearHighlightsInElement(element);
        }
    });
}

/**
 * Pin a highlight
 */
function pinHighlight(chip) {
    chip.classList.add('pinned');
    chip.title = chip.title.replace('Click to pin', 'Click to unpin');
    highlightCitation(chip);
}

/**
 * Unpin a highlight
 */
function unpinHighlight(chip) {
    chip.classList.remove('pinned');
    chip.title = chip.title.replace('Click to unpin', 'Click to pin');
    
    const chunkId = chip.getAttribute('data-chunk-id');
    const element = chunkElementMap.get(chunkId);
    if (element) {
        clearHighlightsInElement(element);
    }
}

/**
 * Clear all highlights
 */
function clearAllHighlights() {
    currentHighlights.forEach(element => {
        clearHighlightsInElement(element);
    });
    
    // Remove all pinned states
    document.querySelectorAll('.citation-chip.pinned').forEach(chip => {
        chip.classList.remove('pinned');
        chip.title = chip.title.replace('Click to unpin', 'Click to pin');
    });
}

/**
 * Clear previous results
 */
function clearPreviousResults() {
    currentAnalysis = null;
    currentHighlights.clear();
    chunkElementMap.clear();
    resultsContainer.style.display = 'none';
    
    if (abortController) {
        abortController.abort();
        abortController = null;
    }
}

/**
 * Show error message
 */
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
}

/**
 * Hide error message
 */
function hideError() {
    errorMessage.style.display = 'none';
}

/**
 * Get user-friendly error message
 */
function getErrorMessage(error) {
    const message = error.message.toLowerCase();
    
    if (message.includes('fetch')) {
        return 'Unable to fetch the webpage. Please check if the URL is accessible.';
    }
    if (message.includes('timeout')) {
        return 'The request timed out. Please try again with a different URL.';
    }
    if (message.includes('content too short')) {
        return 'The webpage doesn\'t have enough content to analyze. Please try a different URL.';
    }
    if (message.includes('invalid url')) {
        return 'Please enter a valid URL starting with http:// or https://';
    }
    if (message.includes('openai') || message.includes('api key')) {
        return 'AI service is temporarily unavailable. Please try again later.';
    }
    
    return error.message || 'An unexpected error occurred. Please try again.';
}

/**
 * Escape HTML to prevent XSS
 */
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

/**
 * Debounce function for performance
 */
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Navigation functions (called from HTML)
window.scrollToSummary = function() {
    document.getElementById('summarySection').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
};

window.scrollToSource = function() {
    document.getElementById('sourceSection').scrollIntoView({
        behavior: 'smooth',
        block: 'start'
    });
};

// Global error handler for unhandled promise rejections
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    showError('An unexpected error occurred. Please refresh and try again.');
    event.preventDefault();
});