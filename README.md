# 🤖 AI Research Assistant

Transform any webpage into actionable insights with AI-powered analysis. This web application intelligently analyzes webpage content, extracts key findings, and presents them with interactive citations and structured summaries.

![AI Research Assistant Demo](https://img.shields.io/badge/Status-Ready%20to%20Use-brightgreen)
![Node.js](https://img.shields.io/badge/Node.js-v18+-blue)
![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4o--mini-orange)

## ✨ Features

- 🌐 **URL Analysis** - Simply paste any webpage URL for instant analysis
- 🎯 **Smart Content Extraction** - Automatically identifies and extracts main content, ignoring navigation and ads
- 🧠 **AI Summarization** - Generates structured insights and key findings using OpenAI GPT-4o-mini
- 🔗 **Interactive Citations** - Click on insights to see source content with highlighting
- 📊 **Structured Output** - Organized main ideas and detailed notes with confidence levels
- 💾 **Export Options** - Download analysis as Markdown or copy to clipboard
- 🎨 **Modern UI** - Beautiful neumorphic design with responsive layout
- ⚡ **Real-time Processing** - Live analysis with progress indicators

## 🏗️ Architecture

```
research-assistant-bookmark/
│
├── backend/                 # Node.js + Express web application
│   ├── server.js           # Main server with API endpoints
│   ├── package.json        # Dependencies and scripts
│   ├── .env.example        # Environment variables template
│   ├── public/             # Static web assets
│   │   ├── index.html      # Homepage
│   │   ├── research.html   # Research analysis page
│   │   └── assets/         # CSS, JS, and images
│   ├── routes/             # API route handlers
│   └── lib/                # Core utilities and AI integration
│
└── README.md               # This file
```

## 🚀 Quick Start

### Prerequisites

- Node.js v18+ installed
- OpenAI API key ([Get one here](https://platform.openai.com/api-keys))

### 1. Clone and Setup Backend

```bash
# Clone the repository (if not already done)
git clone <your-repo-url>
cd research-assistant-bookmark

# Install backend dependencies
cd backend
npm install

# Create environment file
cp .env.example .env

# Edit .env file and add your OpenAI API key
# OPENAI_API_KEY=your_actual_api_key_here
```

### 2. Start the Backend Server

```bash
# From the backend directory
npm start

# Or for development with auto-reload
npm run dev
```

The server will start on `http://localhost:3001`

### 3. Open the Web Application

1. Open your web browser and navigate to `http://localhost:3001`
2. You'll see the AI Research Assistant homepage

### 4. Start Analyzing!

1. Paste any webpage URL into the analysis tool
2. Click "Analyze" to start the AI-powered content analysis
3. Explore the structured insights with interactive citations
4. Export your analysis as Markdown or copy to clipboard

## 📖 Usage Guide

### How It Works

1. **URL Input**: Paste any webpage URL into the research tool
2. **Content Extraction**: The system fetches and intelligently extracts main content, filtering out navigation, ads, and other noise
3. **AI Processing**: Content is analyzed using OpenAI GPT-4o-mini to generate structured insights and key findings
4. **Interactive Display**: Results are presented with clickable citations, organized main ideas, and detailed notes
5. **Export Options**: Download analysis as Markdown or copy to clipboard

### Best Practices

- **Content Length**: Works best on pages with at least 100 characters of meaningful content
- **Content Type**: Optimized for articles, blog posts, research papers, and documentation
- **Language**: Currently optimized for English content
- **Performance**: Keep the backend server running for instant results

### UI Features

- **Confidence Indicators**: Green (high), yellow (medium), gray (low) confidence ratings
- **Responsive Design**: Popup adapts to different screen sizes
- **Loading States**: Clear loading indicators during processing
- **Error Handling**: Helpful error messages with troubleshooting hints

## 🛠️ Development

### Web Application Structure

The application includes these main pages and endpoints:

- `GET /` - Homepage with feature overview
- `GET /research` - Research analysis tool page
- `POST /api/analyze-url` - URL analysis endpoint
- `GET /health` - Health check endpoint

#### Request Format
```json
{
  "text": "Full webpage content...",
  "title": "Page Title",
  "url": "https://example.com"
}
```

#### Response Format
```json
{
  "title": "Processed title",
  "summary": "150-200 word summary...",
  "key_points": [
    {
      "point": "Key insight or finding",
      "confidence": "high|medium|low"
    }
  ]
}
```

### Frontend Components

- **index.html**: Homepage with feature overview and navigation
- **research.html**: Main analysis interface with URL input and results display
- **assets/css/**: Neumorphic design system and component styles
- **assets/js/**: Interactive functionality and API integration

### Environment Variables

```env
OPENAI_API_KEY=your_openai_api_key_here
PORT=3001
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
```

## 🔧 Configuration

### Customizing Content Extraction

Modify the `contentSelectors` array in `bookmarklet.js` to target specific content areas:

```javascript
const contentSelectors = [
  'article',           // Semantic article elements
  'main',             // Main content areas
  '[role="main"]',    // ARIA main landmarks
  '.content',         // Common content classes
  '.post-content',    // Blog post content
  '.article-content', // Article content
  '.entry-content',   // Entry content
  '.page-content'     // Page content
];
```

### Adjusting AI Parameters

Modify the OpenAI API call in `server.js`:

```javascript
{
  model: 'gpt-4o-mini',    // Change model if needed
  max_tokens: 1000,        // Adjust response length
  temperature: 0.3         // Control creativity (0.0-1.0)
}
```

## 🌐 Production Deployment

### Backend Deployment

1. **Environment Setup**:
   ```bash
   NODE_ENV=production
   OPENAI_API_KEY=your_production_api_key
   PORT=3001
   ```

2. **HTTPS Configuration**: Update API_BASE_URL in bookmarklet.js to your production domain

3. **CORS Settings**: Update CORS configuration for your domain

### Frontend Configuration

Update API endpoints in the JavaScript files for production:

```javascript
const API_BASE_URL = 'https://your-domain.com';
```

## 🐛 Troubleshooting

### Common Issues

| Issue | Solution |
|-------|----------|
| "Not enough content found" | Try on pages with more text content (>100 chars) |
| Server connection error | Verify backend is running on correct port |
| Nothing happens when clicking | Check browser console for errors, ensure bookmarklet is properly installed |
| OpenAI API errors | Verify API key is correct and has sufficient credits |
| CORS errors | Ensure CORS is properly configured for your domain |

### Debug Mode

Set `NODE_ENV=development` to see detailed error messages in API responses.

## 🔐 Security Considerations

- **API Keys**: Never expose OpenAI API keys in frontend code
- **CORS**: Configure CORS appropriately for production use
- **Content Filtering**: The system filters out scripts and styles but exercise caution with sensitive content
- **Rate Limiting**: Consider implementing rate limiting for production deployments

## 🚧 Future Enhancements

- [ ] **Source Highlighting**: Click key points to highlight original text on page
- [ ] **Multiple AI Providers**: Support for Anthropic Claude, Google PaLM
- [ ] **Content Context**: Summarize only selected text portions
- [ ] **Storage Integration**: Save summaries to Google Drive or Notion
- [ ] **Team Features**: Share summaries with team members
- [ ] **Analytics**: Track usage and most summarized content types

## 📄 License

MIT License - see LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Make your changes and test thoroughly
4. Commit with clear messages: `git commit -m "Add: feature description"`
5. Push and create a pull request

## 📞 Support

- **Issues**: Open a GitHub issue for bugs or feature requests
- **Documentation**: Check this README for common questions
- **API**: Refer to OpenAI documentation for API-related issues

---

**Built with ❤️ using Node.js, Express, and OpenAI GPT-4o-mini**