# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Development Commands

### Backend Setup and Development
```bash
# Install backend dependencies
cd backend && npm install

# Start development server (with auto-reload)
npm run dev

# Start production server
npm start

# Health check
curl http://localhost:3001/health
```

### Environment Configuration
```bash
# Copy and configure environment variables
cd backend
cp .env.example .env
# Edit .env to add your OPENAI_API_KEY
```

### Testing the Web Application
```bash
# Start backend server
cd backend && npm start

# Open web browser and navigate to:
# http://localhost:3001 - Homepage
# http://localhost:3001/research - Analysis tool
```

## Architecture Overview

This is a **web-based AI research assistant** that analyzes webpage content using OpenAI's GPT-4o-mini. The architecture consists of these main components:

### Backend (`/backend/`)
- **Express.js web application** running on port 3001
- **Multi-page architecture**: Serves static HTML pages and provides API endpoints
- **URL analysis endpoint**: `/api/analyze-url` POST endpoint accepts URLs and returns structured analysis
- **OpenAI integration**: Uses GPT-4o-mini with structured JSON prompting to extract insights and citations
- **Static file serving**: Serves web application files from `/public/*` directory
- **Route handlers**: Organized API routes in `/routes/` directory

### Frontend (`/backend/public/`)
- **Static web application** with modern neumorphic design
- **Homepage (`index.html`)**: Feature overview and navigation
- **Research tool (`research.html`)**: URL input and interactive analysis results
- **Interactive citations**: Click insights to highlight source content
- **Export functionality**: Download as Markdown or copy to clipboard
- **Responsive design**: Works across desktop and mobile devices

### Data Flow
1. User enters webpage URL in the research tool interface
2. URL sent to `/api/analyze-url` endpoint for processing
3. Backend fetches webpage content using intelligent extraction
4. Content analyzed with OpenAI API to generate structured insights with citations
5. Results displayed with interactive citations and organized sections
6. User can explore insights, click citations, and export analysis

## Key Configuration Points

### Content Extraction Selectors
The bookmarklet prioritizes content discovery in this order:
```javascript
const contentSelectors = [
  'article', 'main', '[role="main"]',
  '.content', '.post-content', '.article-content',
  '.entry-content', '.page-content'
];
```

### OpenAI API Parameters
```javascript
{
  model: 'gpt-4o-mini',
  max_tokens: 1000,
  temperature: 0.3  // Low temperature for consistent, factual summaries
}
```

### Environment Variables
- `OPENAI_API_KEY`: Required for AI functionality
- `PORT`: Server port (default 3001)
- `NODE_ENV`: Controls error detail visibility

## Important Implementation Details

### No Build Process
This project uses vanilla JavaScript and CSS - no complex build tools required. Static files are served directly from the `/public/` directory.

### Content Length Validation
- Minimum 100 characters of content required for processing
- Content truncated to 8000 characters before sending to OpenAI to stay within token limits

### Error Handling Strategy
- Frontend gracefully handles network errors with user-friendly messages
- Backend provides detailed errors in development, sanitized in production
- OpenAI API errors are caught and re-thrown with helpful context

### Security Considerations
- API key is server-side only, never exposed to frontend
- Wide CORS policy necessary for bookmarklet functionality across domains
- Content filtering removes scripts/styles but exercise caution with sensitive pages

### Popup Management
- Popup uses `z-index: 999999` to appear above most website elements
- Automatically removes existing popup before showing new one
- Click-outside-to-close and explicit close button for user control