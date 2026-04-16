# Software-Only Pilot Plan

## Executive Summary

This pilot allows you to develop and test the **Private AI Appliance experience** entirely in software, without any hardware setup. You'll build:

1. **Simulated Hardware Backend** - A Node.js server that mimics Raspberry Pi behavior
2. **PWA with Model Management** - Browser interface for selecting, downloading, and switching models
3. **RAG Interface Placeholder** - UI component ready for future implementation

**Use Cases**:

- Develop PWA UI/UX before hardware is ready
- Test model management workflows
- Demo the concept to stakeholders
- Iterate on interface design

**Pilot Success Criteria**:

- A user can open the app on `localhost`, browse models, and complete a simulated download/load cycle
- The chat tab stays disabled until a model is loaded, then returns local simulated responses with visible latency/metrics
- Document upload and mock search work without implying full RAG is already implemented
- The pilot can be demoed end-to-end in under 5 minutes without any manual data cleanup or restarts

**Estimated Build Time**: 4-6 hours  
**Platform**: Any laptop/desktop (macOS/Windows/Linux)  
**Requirements**: Node.js 18+, Modern browser (Chrome/Edge/Firefox)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         DEVELOPMENT LAPTOP                           │
│                                                                      │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │                    BROWSER (PWA)                                │ │
│  │  ┌──────────────┐  ┌──────────────┐  ┌───────────────────┐   │ │
│  │  │ Model Manager│  │ Chat Interface│  │ RAG Placeholder  │   │ │
│  │  │ • Select     │  │ • Messages    │  │ • Document UI    │   │ │
│  │  │ • Download   │  │ • Voice Input │  │ • Search Mock    │   │ │
│  │  │ • Switch     │  │ • Settings    │  │ • Future Feature │   │ │
│  │  └──────────────┘  └──────────────┘  └───────────────────┘   │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                           │                                          │
│                           │ WebSocket / HTTP                       │
│                           │ (localhost:3000)                       │
│                           ▼                                          │
│  ┌────────────────────────────────────────────────────────────────┐ │
│  │           SIMULATED HARDWARE SERVER (Node.js)                  │ │
│  │                                                                  │ │
│  │  ┌─────────────────────────────────────────────────────────┐   │ │
│  │  │              Model Manager Module                       │   │ │
│  │  │  • Simulated "downloads" from HuggingFace               │   │ │
│  │  │  • Model registry (Basic: 1B, 3B | Premium: 8B, 70B)   │   │ │
│  │  │  • "Loading" into simulated VRAM                       │   │ │
│  │  │  • Progress tracking (simulated %)                     │   │ │
│  │  └─────────────────────────────────────────────────────────┘   │ │
│  │                                                                  │ │
│  │  ┌─────────────────────────────────────────────────────────┐   │ │
│  │  │              Simulated LLM Runtime                      │   │ │
│  │  │  • Baseline: mocked responses for demo mode            │   │ │
│  │  │  • Optional stretch: browser inference via             │   │ │
│  │  │    transformers.js (WebGPU/WebGL)                     │   │ │
│  │  │  • Simulates inference speed based on "model size"     │   │ │
│  │  │  • Token generation metrics                           │   │ │
│  │  └─────────────────────────────────────────────────────────┘   │ │
│  │                                                                  │ │
│  │  ┌─────────────────────────────────────────────────────────┐   │ │
│  │  │              Hardware Simulation Layer                    │   │ │
│  │  │  • CPU load simulation                                  │   │ │
│  │  │  • Temperature readings (simulated)                     │   │ │
│  │  │  • Memory usage (simulated 4GB/8GB/16GB tiers)         │   │ │
│  │  │  • Battery level (simulated)                          │   │ │
│  │  └─────────────────────────────────────────────────────────┘   │ │
│  │                                                                  │ │
│  │  ┌─────────────────────────────────────────────────────────┐   │ │
│  │  │              RAG Placeholder Module                     │   │ │
│  │  │  • Document upload API (stores files)                 │   │ │
│  │  │  • Indexing simulation (delayed response)            │   │ │
│  │  │  • Search mock (returns dummy results)                │   │ │
│  │  └─────────────────────────────────────────────────────────┘   │ │
│  │                                                                  │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## Two Implementation Modes

### Mode A: Real AI (Optional stretch goal after baseline)

Uses actual small models running in browser via `transformers.js`

- **Pros**: Real AI responses, tests actual performance
- **Cons**: Requires WebGPU support, larger download (~200MB for small models)
- **Best for**: UI/UX development, real interaction testing
- **Note**: This mode is not implemented by the baseline steps below; add it after the simulated pilot is stable

### Mode B: Simulated AI (Baseline pilot)

Uses mocked responses with realistic delays

- **Pros**: Instant setup, predictable responses, no GPU needed
- **Cons**: Not real AI (just echoes or scripted responses)
- **Best for**: Stakeholder demos, design iteration, offline presentation
- **Note**: The rest of this document implements this mode first

---

## Phase 1: Project Setup (15 minutes)

### Step 1.1: Create Project Structure

```bash
# Create project directory
mkdir -p private-ai-pilot/{server,client,models,uploads,docs}
cd private-ai-pilot

# Initialize server
cd server
npm init -y
npm install express cors ws multer
npm install --save-dev nodemon

# Initialize client
cd ..
cd client
npm init -y
# No build step - vanilla JS for maximum compatibility
```

### Step 1.2: Server Package.json

`server/package.json`:

```json
{
  "name": "private-ai-simulated-server",
  "version": "0.1.0",
  "description": "Simulated hardware backend for Private AI pilot",
  "main": "index.js",
  "scripts": {
    "start": "node index.js",
    "dev": "nodemon index.js"
  },
  "dependencies": {
    "cors": "^2.8.5",
    "express": "^4.18.2",
    "multer": "^1.4.5-lts.1",
    "ws": "^8.14.2"
  },
  "devDependencies": {
    "nodemon": "^3.0.1"
  }
}
```

---

## Phase 2: Simulated Hardware Server (60 minutes)

### Step 2.1: Main Server File

`server/index.js`:

```javascript
/**
 * Private AI Simulated Hardware Server
 * Mimics Raspberry Pi + llama.cpp behavior
 */

const express = require('express');
const cors = require('cors');
const WebSocket = require('ws');
const http = require('http');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Configuration
const PORT = process.env.PORT || 3000;
const MODE = process.env.MODE || 'simulated'; // 'real' or 'simulated'

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../client')));

// Ensure directories exist
const MODELS_DIR = path.join(__dirname, '../models');
const UPLOADS_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(MODELS_DIR)) fs.mkdirSync(MODELS_DIR, { recursive: true });
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ============================================================================
// MODEL REGISTRY (Simulated)
// ============================================================================

const MODEL_REGISTRY = {
  // Basic Tier Models
  'llama-3.2-1b': {
    id: 'llama-3.2-1b',
    name: 'Llama 3.2 1B',
    description: 'Fastest model, good for basic chat',
    size: '0.6 GB',
    sizeBytes: 600 * 1024 * 1024,
    tier: 'basic',
    quantization: 'Q4_K_M',
    parameters: '1B',
    downloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf',
    installed: false,
    downloading: false,
    progress: 0,
    inferenceSpeed: '35 tok/s',
    ramRequired: '2 GB'
  },
  'llama-3.2-3b': {
    id: 'llama-3.2-3b',
    name: 'Llama 3.2 3B',
    description: 'Balanced speed and quality',
    size: '2.0 GB',
    sizeBytes: 2 * 1024 * 1024 * 1024,
    tier: 'basic',
    quantization: 'Q4_K_M',
    parameters: '3B',
    downloadUrl: 'https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf',
    installed: false,
    downloading: false,
    progress: 0,
    inferenceSpeed: '20 tok/s',
    ramRequired: '4 GB'
  },
  
  // Premium Tier Models
  'llama-3.1-8b': {
    id: 'llama-3.1-8b',
    name: 'Llama 3.1 8B',
    description: 'High quality, supports RAG',
    size: '4.7 GB',
    sizeBytes: 4.7 * 1024 * 1024 * 1024,
    tier: 'premium',
    quantization: 'Q4_K_M',
    parameters: '8B',
    downloadUrl: 'https://huggingface.co/bartowski/Meta-Llama-3.1-8B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-8B-Instruct-Q4_K_M.gguf',
    installed: false,
    downloading: false,
    progress: 0,
    inferenceSpeed: '12 tok/s',
    ramRequired: '8 GB'
  },
  'qwen2.5-7b': {
    id: 'qwen2.5-7b',
    name: 'Qwen 2.5 7B',
    description: 'Strong multilingual performance',
    size: '4.4 GB',
    sizeBytes: 4.4 * 1024 * 1024 * 1024,
    tier: 'premium',
    quantization: 'Q4_K_M',
    parameters: '7B',
    downloadUrl: 'https://huggingface.co/bartowski/Qwen2.5-7B-Instruct-GGUF/resolve/main/Qwen2.5-7B-Instruct-Q4_K_M.gguf',
    installed: false,
    downloading: false,
    progress: 0,
    inferenceSpeed: '14 tok/s',
    ramRequired: '8 GB'
  },
  
  // Enterprise Tier Models
  'llama-3.1-70b': {
    id: 'llama-3.1-70b',
    name: 'Llama 3.1 70B (Q4)',
    description: 'Maximum quality (requires enterprise tier)',
    size: '40 GB',
    sizeBytes: 40 * 1024 * 1024 * 1024,
    tier: 'enterprise',
    quantization: 'Q4_K_M',
    parameters: '70B',
    downloadUrl: 'https://huggingface.co/bartowski/Meta-Llama-3.1-70B-Instruct-GGUF/resolve/main/Meta-Llama-3.1-70B-Instruct-Q4_K_M.gguf',
    installed: false,
    downloading: false,
    progress: 0,
    inferenceSpeed: '2 tok/s',
    ramRequired: '48 GB',
    locked: true  // Requires enterprise license
  }
};

// Current state
let currentState = {
  currentModel: null,
  loadedModel: null,
  systemStatus: {
    cpuUsage: 0,
    memoryUsed: 0,
    memoryTotal: 8 * 1024 * 1024 * 1024, // 8GB simulated
    temperature: 45,
    uptime: 0,
    batteryLevel: 85,
    isCharging: true
  },
  conversations: [],
  isInferencing: false
};

const downloadTimers = new Map();

// Load saved state
const stateFile = path.join(__dirname, 'state.json');
if (fs.existsSync(stateFile)) {
  const saved = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  currentState = { ...currentState, ...saved };
  // Restore model registry state
  Object.keys(saved.installedModels || {}).forEach(id => {
    if (MODEL_REGISTRY[id]) {
      MODEL_REGISTRY[id].installed = true;
    }
  });
}

function saveState() {
  const toSave = {
    currentModel: currentState.currentModel,
    loadedModel: currentState.loadedModel,
    installedModels: Object.fromEntries(
      Object.entries(MODEL_REGISTRY)
        .filter(([_, m]) => m.installed)
        .map(([id, _]) => [id, true])
    ),
    conversations: currentState.conversations.slice(-10) // Keep last 10
  };
  fs.writeFileSync(stateFile, JSON.stringify(toSave, null, 2));
}

// ============================================================================
// API ROUTES
// ============================================================================

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    mode: MODE,
    version: '0.1.0-pilot',
    loadedModel: currentState.loadedModel,
    uptime: process.uptime()
  });
});

// System status (simulated hardware metrics)
app.get('/api/system/status', (req, res) => {
  // Simulate fluctuating metrics
  currentState.systemStatus.cpuUsage = Math.min(100, 
    currentState.systemStatus.cpuUsage + (Math.random() - 0.5) * 10
  );
  currentState.systemStatus.temperature = Math.max(35, Math.min(75,
    currentState.systemStatus.temperature + (Math.random() - 0.5) * 2
  ));
  currentState.systemStatus.memoryUsed = Math.floor(
    (currentState.systemStatus.memoryTotal * 0.3) + 
    (currentState.isInferencing ? currentState.systemStatus.memoryTotal * 0.3 : 0)
  );
  
  res.json({
    ...currentState.systemStatus,
    memoryUsedGB: (currentState.systemStatus.memoryUsed / 1024 / 1024 / 1024).toFixed(2),
    memoryTotalGB: (currentState.systemStatus.memoryTotal / 1024 / 1024 / 1024).toFixed(0),
    isInferencing: currentState.isInferencing,
    currentModel: currentState.currentModel
  });
});

// Get available models
app.get('/api/models', (req, res) => {
  const models = Object.values(MODEL_REGISTRY).map(m => ({
    ...m,
    downloadUrl: undefined // Don't expose URL to client
  }));
  res.json({ models });
});

// Get installed/downloaded models
app.get('/api/models/installed', (req, res) => {
  const installed = Object.values(MODEL_REGISTRY)
    .filter(m => m.installed)
    .map(m => ({ ...m, downloadUrl: undefined }));
  res.json({ models: installed });
});

// Start model download (simulated)
app.post('/api/models/download/:modelId', async (req, res) => {
  const { modelId } = req.params;
  const model = MODEL_REGISTRY[modelId];
  
  if (!model) {
    return res.status(404).json({ error: 'Model not found' });
  }
  
  if (model.locked) {
    return res.status(403).json({ error: 'Enterprise license required' });
  }
  
  if (model.installed) {
    return res.json({ status: 'already_installed', model: { ...model, downloadUrl: undefined } });
  }
  
  if (model.downloading) {
    return res.json({ status: 'downloading', progress: model.progress });
  }
  
  // Start simulated download
  model.downloading = true;
  model.progress = 0;
  
  // Simulate download progress
  const downloadInterval = setInterval(() => {
    if (!model.downloading) {
      clearInterval(downloadInterval);
      downloadTimers.delete(modelId);
      return;
    }

    model.progress += Math.random() * 15;
    
    if (model.progress >= 100) {
      model.progress = 100;
      model.downloading = false;
      model.installed = true;
      clearInterval(downloadInterval);
      downloadTimers.delete(modelId);
      saveState();
      
      // Notify via WebSocket
      broadcast({
        type: 'download_complete',
        modelId: model.id
      });
    }
  }, 500);

  downloadTimers.set(modelId, downloadInterval);
  
  res.json({ status: 'started', modelId });
});

// Get download progress
app.get('/api/models/download/:modelId/progress', (req, res) => {
  const { modelId } = req.params;
  const model = MODEL_REGISTRY[modelId];
  
  if (!model) {
    return res.status(404).json({ error: 'Model not found' });
  }
  
  res.json({
    modelId,
    downloading: model.downloading,
    progress: model.progress,
    installed: model.installed
  });
});

// Cancel download
app.post('/api/models/download/:modelId/cancel', (req, res) => {
  const { modelId } = req.params;
  const model = MODEL_REGISTRY[modelId];
  
  if (model && model.downloading) {
    model.downloading = false;
    model.progress = 0;

    const timer = downloadTimers.get(modelId);
    if (timer) {
      clearInterval(timer);
      downloadTimers.delete(modelId);
    }
  }
  
  res.json({ status: 'cancelled', modelId });
});

// Load model into "VRAM" (simulated)
app.post('/api/models/load/:modelId', async (req, res) => {
  const { modelId } = req.params;
  const model = MODEL_REGISTRY[modelId];
  
  if (!model) {
    return res.status(404).json({ error: 'Model not found' });
  }
  
  if (!model.installed) {
    return res.status(400).json({ error: 'Model not installed. Download first.' });
  }
  
  // Simulate loading time based on model size
  const loadTime = model.sizeBytes > 2 * 1024 * 1024 * 1024 ? 3000 : 1500;
  
  res.json({ status: 'loading', estimatedTime: loadTime });
  
  // Simulate loading delay
  setTimeout(() => {
    currentState.loadedModel = modelId;
    currentState.currentModel = {
      id: model.id,
      name: model.name,
      parameters: model.parameters,
      inferenceSpeed: model.inferenceSpeed
    };
    saveState();
    
    broadcast({
      type: 'model_loaded',
      model: currentState.currentModel
    });
  }, loadTime);
});

// Unload current model
app.post('/api/models/unload', (req, res) => {
  currentState.loadedModel = null;
  currentState.currentModel = null;
  saveState();
  
  broadcast({
    type: 'model_unloaded'
  });
  
  res.json({ status: 'unloaded' });
});

// Delete model
app.delete('/api/models/:modelId', (req, res) => {
  const { modelId } = req.params;
  const model = MODEL_REGISTRY[modelId];
  
  if (!model) {
    return res.status(404).json({ error: 'Model not found' });
  }
  
  if (currentState.loadedModel === modelId) {
    return res.status(400).json({ error: 'Cannot delete loaded model. Unload first.' });
  }
  
  model.installed = false;
  model.progress = 0;
  saveState();
  
  res.json({ status: 'deleted', modelId });
});

// ============================================================================
// CHAT API (Simulated)
// ============================================================================

// Simple chat endpoint
app.post('/api/chat', async (req, res) => {
  const { message, history = [] } = req.body;
  
  if (!currentState.loadedModel) {
    return res.status(400).json({ 
      error: 'No model loaded',
      message: 'Please select and load a model first in the Model Manager'
    });
  }
  
  const model = MODEL_REGISTRY[currentState.loadedModel];
  currentState.isInferencing = true;
  
  // Simulate inference time based on model speed
  const tokensPerSecond = parseInt(model.inferenceSpeed);
  const responseLength = Math.floor(Math.random() * 50) + 30; // 30-80 tokens
  const inferenceTime = (responseLength / tokensPerSecond) * 1000;
  
  // Generate simulated response
  await new Promise(resolve => setTimeout(resolve, inferenceTime));
  
  currentState.isInferencing = false;
  
  const response = generateSimulatedResponse(message, model.name);
  
  res.json({
    response,
    tokensGenerated: responseLength,
    tokensPerSecond,
    inferenceTime: inferenceTime.toFixed(0),
    model: model.name
  });
});

// Streaming chat endpoint
app.post('/api/chat/stream', (req, res) => {
  const { message } = req.body;
  
  if (!currentState.loadedModel) {
    return res.status(400).json({ error: 'No model loaded' });
  }
  
  const model = MODEL_REGISTRY[currentState.loadedModel];
  
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  
  const response = generateSimulatedResponse(message, model.name);
  const words = response.split(' ');
  const delay = 1000 / parseInt(model.inferenceSpeed); // ms per word
  
  let index = 0;
  const interval = setInterval(() => {
    if (index >= words.length) {
      res.write('data: [DONE]\n\n');
      clearInterval(interval);
      res.end();
      return;
    }
    
    const chunk = words.slice(index, index + 3).join(' ') + ' ';
    res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
    index += 3;
  }, delay * 3);
  
  req.on('close', () => clearInterval(interval));
});

function generateSimulatedResponse(userMessage, modelName) {
  // Simple response templates for demo
  const responses = [
    `I'm running locally on the ${modelName} model. Your message "${userMessage.substring(0, 30)}..." was processed entirely on-device without any cloud connection.`,
    
    `As an AI running on ${modelName}, I can confirm your data stays private. You asked about: "${userMessage}". This response was generated locally in your browser simulation.`,
    
    `The ${modelName} model is handling your request. Since this is a simulation, I'm providing a templated response. In the real implementation, this would be actual LLM output from llama.cpp.`,
    
    `Hello! I'm currently simulating the behavior of ${modelName}. Your input "${userMessage.substring(0, 40)}" would typically receive a contextual AI response here.`,
  ];
  
  // Deterministic selection based on message length
  const index = userMessage.length % responses.length;
  return responses[index];
}

// ============================================================================
// RAG PLACEHOLDER API
// ============================================================================

// Upload document (for future RAG implementation)
const upload = multer({ dest: UPLOADS_DIR });

app.post('/api/rag/documents', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  const docId = Date.now().toString(36);
  
  // Simulate indexing delay
  setTimeout(() => {
    broadcast({
      type: 'document_indexed',
      docId,
      filename: req.file.originalname
    });
  }, 2000);
  
  res.json({
    status: 'uploaded',
    docId,
    filename: req.file.originalname,
    size: req.file.size,
    message: 'Document stored. RAG indexing will be implemented in next phase.'
  });
});

// List uploaded documents
app.get('/api/rag/documents', (req, res) => {
  const files = fs.readdirSync(UPLOADS_DIR)
    .filter(f => f !== '.gitkeep')
    .map(f => {
      const stats = fs.statSync(path.join(UPLOADS_DIR, f));
      return {
        id: f,
        filename: f,
        size: stats.size,
        uploaded: stats.mtime
      };
    });
  
  res.json({ documents: files });
});

// Mock search endpoint (returns dummy results)
app.post('/api/rag/search', (req, res) => {
  const { query } = req.body;
  
  // Return mock search results
  res.json({
    query,
    results: [
      {
        chunk: `This is a simulated search result for "${query}". The actual RAG implementation will search through indexed document chunks and return relevant passages.`,
        source: 'document_1.pdf',
        score: 0.92
      },
      {
        chunk: 'RAG (Retrieval-Augmented Generation) combines document search with LLM generation. This placeholder shows what the UI will look like.',
        source: 'document_2.pdf',
        score: 0.85
      }
    ],
    message: 'RAG search is a mock. Full implementation coming in next phase.'
  });
});

// ============================================================================
// WEBSOCKET (Real-time updates)
// ============================================================================

function broadcast(data) {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

wss.on('connection', (ws) => {
  console.log('Client connected');
  
  // Send current state
  ws.send(JSON.stringify({
    type: 'init',
    currentModel: currentState.currentModel,
    loadedModel: currentState.loadedModel
  }));
  
  ws.on('close', () => {
    console.log('Client disconnected');
  });
});

// ============================================================================
// START SERVER
// ============================================================================

server.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║     Private AI - Simulated Hardware Server (Pilot)         ║
╠════════════════════════════════════════════════════════════╣
║  Mode: ${MODE.padEnd(56)}║
║  Port: ${PORT.toString().padEnd(56)}║
║                                                            ║
║  Endpoints:                                                ║
║    • http://localhost:${PORT}/         - PWA Interface            ║
║    • http://localhost:${PORT}/api/health - Health check            ║
║    • http://localhost:${PORT}/api/models - Model list              ║
║                                                            ║
║  Features:                                                 ║
║    • Model download simulation                             ║
║    • Simulated LLM inference                               ║
║    • Hardware metrics (CPU, temp, RAM)                     ║
║    • RAG placeholder API                                     ║
╚════════════════════════════════════════════════════════════╝
  `);
});
```

---

## Phase 3: PWA with Model Manager (90 minutes)

### Step 3.1: HTML Structure

`client/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Private AI - Model Manager</title>
    <link rel="manifest" href="./manifest.json">
    <link rel="stylesheet" href="./styles.css">
</head>
<body>
    <div id="app">
        <!-- Header -->
        <header class="app-header">
            <div class="logo">
                <span class="logo-icon">🔒</span>
                <span class="logo-text">Private AI</span>
                <span class="pilot-badge">PILOT</span>
            </div>
            <div class="header-right">
                <div class="system-status" id="systemStatus">
                    <span class="status-indicator"></span>
                    <span class="status-text">Checking...</span>
                </div>
                <button class="btn-icon" id="settingsBtn" title="Settings">⚙️</button>
            </div>
        </header>

        <!-- Main Navigation -->
        <nav class="app-nav">
            <button class="nav-btn active" data-tab="models">
                <span class="nav-icon">🤖</span>
                <span class="nav-text">Models</span>
            </button>
            <button class="nav-btn" data-tab="chat" id="chatTabBtn" disabled>
                <span class="nav-icon">💬</span>
                <span class="nav-text">Chat</span>
                <span class="nav-badge" id="chatBadge" style="display: none;">!</span>
            </button>
            <button class="nav-btn" data-tab="rag">
                <span class="nav-icon">📄</span>
                <span class="nav-text">Documents</span>
                <span class="nav-badge beta">BETA</span>
            </button>
        </nav>

        <!-- Main Content Area -->
        <main class="app-main">
            
            <!-- MODELS TAB -->
            <section id="modelsTab" class="tab-content active">
                <div class="section-header">
                    <h2>Model Manager</h2>
                    <p class="section-desc">Select, download, and manage AI models</p>
                </div>

                <!-- Current Model Card -->
                <div id="currentModelCard" class="current-model-card" style="display: none;">
                    <div class="model-info">
                        <h3>Currently Loaded</h3>
                        <div class="loaded-model-details">
                            <span class="model-name" id="loadedModelName">-</span>
                            <span class="model-specs" id="loadedModelSpecs">-</span>
                        </div>
                    </div>
                    <div class="model-actions">
                        <button class="btn btn-secondary" id="unloadModelBtn">Unload</button>
                        <button class="btn btn-primary" id="openChatBtn">Open Chat</button>
                    </div>
                </div>

                <!-- Model Categories -->
                <div class="model-categories">
                    <!-- Basic Tier -->
                    <div class="tier-section">
                        <div class="tier-header">
                            <h3>Basic Tier</h3>
                            <span class="tier-badge basic">Included</span>
                        </div>
                        <div class="model-list" id="basicModels">
                            <!-- Populated by JS -->
                        </div>
                    </div>

                    <!-- Premium Tier -->
                    <div class="tier-section">
                        <div class="tier-header">
                            <h3>Premium Tier</h3>
                            <span class="tier-badge premium">Upgrade</span>
                        </div>
                        <div class="model-list" id="premiumModels">
                            <!-- Populated by JS -->
                        </div>
                    </div>

                    <!-- Enterprise Tier -->
                    <div class="tier-section locked">
                        <div class="tier-header">
                            <h3>Enterprise Tier</h3>
                            <span class="tier-badge enterprise">Contact Us</span>
                        </div>
                        <div class="model-list" id="enterpriseModels">
                            <!-- Populated by JS -->
                        </div>
                    </div>
                </div>
            </section>

            <!-- CHAT TAB -->
            <section id="chatTab" class="tab-content">
                <div class="chat-container">
                    <div id="chatMessages" class="chat-messages">
                        <div class="system-message">
                            Welcome to Private AI! Your conversations are processed locally.
                            <br>Current model: <strong id="chatModelName">None loaded</strong>
                        </div>
                    </div>
                    <div class="chat-input-area">
                        <div class="input-wrapper">
                            <textarea 
                                id="messageInput" 
                                placeholder="Type your message... (Shift+Enter for new line)"
                                rows="1"
                                disabled
                            ></textarea>
                            <button class="btn-send" id="sendBtn" disabled>
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <line x1="22" y1="2" x2="11" y2="13"></line>
                                    <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                                </svg>
                            </button>
                        </div>
                        <div class="input-hints">
                            <span class="hint">Press Enter to send</span>
                            <span class="model-indicator" id="inputModelIndicator">No model loaded</span>
                        </div>
                    </div>
                </div>
            </section>

            <!-- RAG TAB (Placeholder) -->
            <section id="ragTab" class="tab-content">
                <div class="rag-placeholder">
                    <div class="placeholder-icon">📚</div>
                    <h2>Document Intelligence</h2>
                    <p class="placeholder-desc">
                        Upload documents and ask questions about their content.
                        This feature is coming in the next phase.
                    </p>
                    
                    <!-- Mock UI for demonstration -->
                    <div class="rag-mock-ui">
                        <div class="upload-zone" id="uploadZone">
                            <span class="upload-icon">📁</span>
                            <p>Drop PDFs here or click to browse</p>
                            <input type="file" id="fileInput" accept=".pdf,.txt,.md" multiple hidden>
                        </div>
                        
                        <div class="document-list" id="documentList">
                            <h4>Uploaded Documents (Simulation)</h4>
                            <p class="empty-state">No documents uploaded yet</p>
                        </div>
                        
                        <div class="rag-search-mock">
                            <h4>Search Documents</h4>
                            <div class="search-box">
                                <input type="text" id="ragSearchInput" placeholder="Ask about your documents...">
                                <button class="btn btn-secondary" id="ragSearchBtn">Search</button>
                            </div>
                            <div id="ragResults" class="search-results"></div>
                        </div>
                    </div>
                    
                    <div class="placeholder-note">
                        <strong>Note:</strong> This is a UI preview. Full RAG implementation 
                        with ChromaDB and embeddings will be integrated in the hardware prototype phase.
                    </div>
                </div>
            </section>
        </main>

        <!-- Download Progress Modal -->
        <div id="downloadModal" class="modal" style="display: none;">
            <div class="modal-content">
                <h3>Downloading Model</h3>
                <div class="download-info">
                    <span id="downloadModelName" class="download-name">-</span>
                    <span id="downloadSize" class="download-size">-</span>
                </div>
                <div class="progress-bar">
                    <div id="downloadProgress" class="progress-fill" style="width: 0%"></div>
                </div>
                <div class="progress-stats">
                    <span id="downloadPercent">0%</span>
                    <span id="downloadSpeed">-</span>
                </div>
                <button class="btn btn-secondary" id="cancelDownloadBtn">Cancel</button>
            </div>
        </div>

        <!-- Model Details Modal -->
        <div id="modelDetailsModal" class="modal" style="display: none;">
            <div class="modal-content model-details">
                <button class="modal-close" id="closeDetailsBtn">&times;</button>
                <h2 id="detailsModelName">Model Name</h2>
                <div class="model-details-grid">
                    <div class="detail-item">
                        <span class="detail-label">Parameters</span>
                        <span id="detailsParams" class="detail-value">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Quantization</span>
                        <span id="detailsQuant" class="detail-value">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Size</span>
                        <span id="detailsSize" class="detail-value">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Inference Speed</span>
                        <span id="detailsSpeed" class="detail-value">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">RAM Required</span>
                        <span id="detailsRam" class="detail-value">-</span>
                    </div>
                    <div class="detail-item">
                        <span class="detail-label">Tier</span>
                        <span id="detailsTier" class="detail-value tier-badge">-</span>
                    </div>
                </div>
                <p id="detailsDescription" class="model-description">-</p>
                <div class="modal-actions" id="detailsActions">
                    <!-- Populated by JS -->
                </div>
            </div>
        </div>

        <!-- Toast Notifications -->
    <div id="toastContainer" class="toast-container"></div>
    </div>

    <script>
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('./sw.js').catch(console.error);
            });
        }
    </script>
    <script src="./app.js"></script>
</body>
</html>
```

### Step 3.2: CSS Styles (Key Sections)

`client/styles.css` - Key components:

```css
/* ===== VARIABLES ===== */
:root {
  --primary: #1E3A5F;
  --primary-light: #4A7C9B;
  --accent: #E8A838;
  --success: #4CAF50;
  --warning: #FF9800;
  --danger: #F44336;
  
  --bg: #F5F7FA;
  --surface: #FFFFFF;
  --text: #333333;
  --text-secondary: #666666;
  --border: #E0E0E0;
  
  --basic: #2196F3;
  --premium: #9C27B0;
  --enterprise: #FF5722;
  
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.1);
  --shadow-md: 0 4px 6px rgba(0,0,0,0.1);
  --shadow-lg: 0 10px 20px rgba(0,0,0,0.15);
  
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
}

/* ===== BASE ===== */
* { margin: 0; padding: 0; box-sizing: border-box; }

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  background: var(--bg);
  color: var(--text);
  height: 100vh;
  overflow: hidden;
}

#app {
  display: flex;
  flex-direction: column;
  height: 100vh;
}

/* ===== HEADER ===== */
.app-header {
  background: var(--primary);
  color: white;
  padding: 12px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: var(--shadow-md);
}

.logo {
  display: flex;
  align-items: center;
  gap: 10px;
}

.logo-icon { font-size: 28px; }

.logo-text {
  font-size: 22px;
  font-weight: 700;
}

.pilot-badge {
  background: var(--accent);
  color: var(--primary);
  font-size: 10px;
  padding: 3px 8px;
  border-radius: 4px;
  font-weight: 700;
}

.system-status {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 14px;
}

.status-indicator {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: var(--success);
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

/* ===== NAVIGATION ===== */
.app-nav {
  display: flex;
  background: var(--surface);
  border-bottom: 1px solid var(--border);
  padding: 0 20px;
}

.nav-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 16px 20px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 14px;
  cursor: pointer;
  border-bottom: 3px solid transparent;
  transition: all 0.2s;
}

.nav-btn:hover { color: var(--text); }

.nav-btn.active {
  color: var(--primary);
  border-bottom-color: var(--primary);
}

.nav-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.nav-badge {
  background: var(--danger);
  color: white;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 10px;
  margin-left: 4px;
}

.nav-badge.beta {
  background: var(--warning);
  color: var(--text);
}

/* ===== MAIN CONTENT ===== */
.app-main {
  flex: 1;
  overflow: hidden;
  position: relative;
}

.tab-content {
  display: none;
  height: 100%;
  overflow-y: auto;
  padding: 20px;
}

.tab-content.active { display: block; }

/* ===== MODELS TAB ===== */
.section-header {
  margin-bottom: 24px;
}

.section-header h2 {
  font-size: 24px;
  margin-bottom: 4px;
}

.section-desc {
  color: var(--text-secondary);
}

/* Current Model Card */
.current-model-card {
  background: linear-gradient(135deg, var(--primary) 0%, var(--primary-light) 100%);
  color: white;
  padding: 20px;
  border-radius: var(--radius-md);
  margin-bottom: 24px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  box-shadow: var(--shadow-md);
}

.loaded-model-details {
  margin-top: 8px;
}

.model-name {
  font-size: 20px;
  font-weight: 600;
  display: block;
}

.model-specs {
  font-size: 14px;
  opacity: 0.9;
}

.model-actions {
  display: flex;
  gap: 12px;
}

/* Tier Sections */
.tier-section {
  margin-bottom: 24px;
}

.tier-section.locked {
  opacity: 0.6;
}

.tier-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.tier-header h3 {
  font-size: 18px;
}

.tier-badge {
  font-size: 12px;
  padding: 4px 12px;
  border-radius: 12px;
  font-weight: 600;
  text-transform: uppercase;
}

.tier-badge.basic { background: var(--basic); color: white; }
.tier-badge.premium { background: var(--premium); color: white; }
.tier-badge.enterprise { background: var(--enterprise); color: white; }

/* Model Cards */
.model-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 16px;
}

.model-card {
  background: var(--surface);
  border: 2px solid var(--border);
  border-radius: var(--radius-md);
  padding: 16px;
  transition: all 0.2s;
  cursor: pointer;
}

.model-card:hover {
  border-color: var(--primary-light);
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.model-card.installed {
  border-color: var(--success);
  background: linear-gradient(to bottom right, white, #F1F8E9);
}

.model-card.loading {
  border-color: var(--warning);
  animation: shimmer 2s infinite;
}

@keyframes shimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}

.model-card-header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  margin-bottom: 12px;
}

.model-card-title {
  font-size: 16px;
  font-weight: 600;
}

.model-card-params {
  font-size: 12px;
  color: var(--text-secondary);
  background: var(--bg);
  padding: 2px 8px;
  border-radius: 4px;
}

.model-card-desc {
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 12px;
  line-height: 1.4;
}

.model-card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.model-card-size {
  font-size: 13px;
  color: var(--text-secondary);
}

.model-status {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Buttons */
.btn {
  padding: 10px 20px;
  border: none;
  border-radius: var(--radius-sm);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: var(--primary);
  color: white;
}

.btn-primary:hover {
  background: var(--primary-light);
}

.btn-secondary {
  background: var(--bg);
  color: var(--text);
  border: 1px solid var(--border);
}

.btn-secondary:hover {
  background: var(--border);
}

.btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.btn-icon {
  background: transparent;
  border: none;
  font-size: 20px;
  cursor: pointer;
  padding: 4px;
}

/* ===== CHAT TAB ===== */
.chat-container {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-width: 900px;
  margin: 0 auto;
}

.chat-messages {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
  background: var(--surface);
  border-radius: var(--radius-md);
  margin-bottom: 16px;
}

.system-message {
  background: #E8F5E9;
  color: #2E7D32;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  font-size: 14px;
  margin-bottom: 16px;
}

.message {
  margin-bottom: 16px;
  max-width: 80%;
  animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
  from { opacity: 0; transform: translateY(10px); }
  to { opacity: 1; transform: translateY(0); }
}

.message.user {
  margin-left: auto;
  text-align: right;
}

.message-bubble {
  display: inline-block;
  padding: 12px 16px;
  border-radius: var(--radius-md);
  text-align: left;
}

.message.user .message-bubble {
  background: var(--primary);
  color: white;
  border-bottom-right-radius: 4px;
}

.message.assistant .message-bubble {
  background: var(--bg);
  border: 1px solid var(--border);
  border-bottom-left-radius: 4px;
}

.message-meta {
  font-size: 12px;
  color: var(--text-secondary);
  margin-top: 4px;
}

.chat-input-area {
  background: var(--surface);
  padding: 16px;
  border-radius: var(--radius-md);
  border: 1px solid var(--border);
}

.input-wrapper {
  display: flex;
  gap: 12px;
  align-items: flex-end;
}

#messageInput {
  flex: 1;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  font-size: 15px;
  resize: none;
  min-height: 48px;
  max-height: 150px;
  font-family: inherit;
}

#messageInput:focus {
  outline: none;
  border-color: var(--primary-light);
}

#messageInput:disabled {
  background: var(--bg);
  cursor: not-allowed;
}

.btn-send {
  width: 48px;
  height: 48px;
  border: none;
  border-radius: 50%;
  background: var(--primary);
  color: white;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-send:hover {
  background: var(--primary-light);
  transform: scale(1.05);
}

.btn-send:disabled {
  background: var(--border);
  cursor: not-allowed;
  transform: none;
}

.input-hints {
  display: flex;
  justify-content: space-between;
  margin-top: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

/* ===== RAG PLACEHOLDER ===== */
.rag-placeholder {
  text-align: center;
  padding: 40px 20px;
  max-width: 800px;
  margin: 0 auto;
}

.placeholder-icon {
  font-size: 64px;
  margin-bottom: 20px;
}

.rag-placeholder h2 {
  margin-bottom: 12px;
}

.placeholder-desc {
  color: var(--text-secondary);
  margin-bottom: 32px;
  max-width: 500px;
  margin-left: auto;
  margin-right: auto;
}

.rag-mock-ui {
  background: var(--surface);
  border: 2px dashed var(--border);
  border-radius: var(--radius-md);
  padding: 32px;
  text-align: left;
  margin-bottom: 24px;
}

.upload-zone {
  border: 2px dashed var(--primary-light);
  border-radius: var(--radius-md);
  padding: 40px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  margin-bottom: 24px;
}

.upload-zone:hover {
  background: rgba(74, 124, 155, 0.05);
}

.upload-icon {
  font-size: 48px;
  display: block;
  margin-bottom: 12px;
}

.document-list {
  margin-bottom: 24px;
}

.document-list h4 {
  font-size: 16px;
  margin-bottom: 12px;
}

.empty-state {
  color: var(--text-secondary);
  font-style: italic;
}

.rag-search-mock h4 {
  font-size: 16px;
  margin-bottom: 12px;
}

.search-box {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.search-box input {
  flex: 1;
  padding: 12px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 14px;
}

.placeholder-note {
  background: #FFF3E0;
  color: #E65100;
  padding: 16px;
  border-radius: var(--radius-sm);
  font-size: 14px;
}

/* ===== MODALS ===== */
.modal {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0,0,0,0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.modal-content {
  background: var(--surface);
  border-radius: var(--radius-lg);
  padding: 32px;
  width: 90%;
  max-width: 500px;
  box-shadow: var(--shadow-lg);
}

.modal-close {
  float: right;
  background: none;
  border: none;
  font-size: 24px;
  cursor: pointer;
  color: var(--text-secondary);
}

/* Progress Bar */
.progress-bar {
  height: 8px;
  background: var(--border);
  border-radius: 4px;
  overflow: hidden;
  margin: 16px 0;
}

.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, var(--primary) 0%, var(--primary-light) 100%);
  transition: width 0.3s ease;
}

.progress-stats {
  display: flex;
  justify-content: space-between;
  font-size: 14px;
  color: var(--text-secondary);
  margin-bottom: 16px;
}

/* Model Details */
.model-details-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
  margin: 20px 0;
}

.detail-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.detail-label {
  font-size: 12px;
  color: var(--text-secondary);
  text-transform: uppercase;
}

.detail-value {
  font-size: 16px;
  font-weight: 600;
}

.model-description {
  color: var(--text-secondary);
  line-height: 1.6;
  margin-bottom: 24px;
}

.modal-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

/* ===== TOASTS ===== */
.toast-container {
  position: fixed;
  bottom: 20px;
  right: 20px;
  z-index: 1001;
}

.toast {
  background: var(--surface);
  border-left: 4px solid var(--success);
  padding: 16px 20px;
  border-radius: var(--radius-sm);
  box-shadow: var(--shadow-lg);
  margin-top: 12px;
  animation: slideIn 0.3s ease;
  max-width: 400px;
}

.toast.error { border-left-color: var(--danger); }
.toast.warning { border-left-color: var(--warning); }

@keyframes slideIn {
  from { transform: translateX(100%); opacity: 0; }
  to { transform: translateX(0); opacity: 1; }
}

/* ===== RESPONSIVE ===== */
@media (max-width: 768px) {
  .model-list {
    grid-template-columns: 1fr;
  }
  
  .nav-text {
    display: none;
  }
  
  .current-model-card {
    flex-direction: column;
    text-align: center;
    gap: 16px;
  }
  
  .model-details-grid {
    grid-template-columns: 1fr;
  }
}

/* ===== LOADING STATES ===== */
.loading-spinner {
  display: inline-block;
  width: 20px;
  height: 20px;
  border: 3px solid rgba(255,255,255,.3);
  border-radius: 50%;
  border-top-color: white;
  animation: spin 1s ease-in-out infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
```

### Step 3.3: JavaScript Application Logic

`client/app.js` - Main application (condensed structure):

```javascript
/**
 * Private AI Pilot - PWA Application
 * Model Manager + Chat + RAG Placeholder
 */

class PrivateAIApp {
  constructor() {
    this.API_URL = ''; // Same origin
    this.WS_URL = `ws://${window.location.host}`;
    
    this.state = {
      currentTab: 'models',
      models: [],
      installedModels: [],
      loadedModel: null,
      currentModel: null,
      downloading: null,
      systemStatus: null,
      messages: []
    };
    
    this.ws = null;
    this.elements = {};
    this.downloadInterval = null;
    
    this.init();
  }
  
  init() {
    this.cacheElements();
    this.bindEvents();
    this.connectWebSocket();
    this.loadModels();
    this.startStatusPolling();
  }
  
  cacheElements() {
    // Cache all DOM elements
    this.elements = {
      // Tabs
      tabButtons: document.querySelectorAll('.nav-btn'),
      tabContents: document.querySelectorAll('.tab-content'),
      
      // Models tab
      basicModels: document.getElementById('basicModels'),
      premiumModels: document.getElementById('premiumModels'),
      enterpriseModels: document.getElementById('enterpriseModels'),
      currentModelCard: document.getElementById('currentModelCard'),
      loadedModelName: document.getElementById('loadedModelName'),
      loadedModelSpecs: document.getElementById('loadedModelSpecs'),
      unloadModelBtn: document.getElementById('unloadModelBtn'),
      openChatBtn: document.getElementById('openChatBtn'),
      
      // Chat tab
      chatMessages: document.getElementById('chatMessages'),
      messageInput: document.getElementById('messageInput'),
      sendBtn: document.getElementById('sendBtn'),
      chatModelName: document.getElementById('chatModelName'),
      inputModelIndicator: document.getElementById('inputModelIndicator'),
      chatBadge: document.getElementById('chatBadge'),
      chatTabBtn: document.getElementById('chatTabBtn'),
      
      // RAG tab
      uploadZone: document.getElementById('uploadZone'),
      fileInput: document.getElementById('fileInput'),
      documentList: document.getElementById('documentList'),
      ragSearchInput: document.getElementById('ragSearchInput'),
      ragSearchBtn: document.getElementById('ragSearchBtn'),
      ragResults: document.getElementById('ragResults'),
      
      // Modals
      downloadModal: document.getElementById('downloadModal'),
      downloadModelName: document.getElementById('downloadModelName'),
      downloadSize: document.getElementById('downloadSize'),
      downloadProgress: document.getElementById('downloadProgress'),
      downloadPercent: document.getElementById('downloadPercent'),
      cancelDownloadBtn: document.getElementById('cancelDownloadBtn'),
      
      modelDetailsModal: document.getElementById('modelDetailsModal'),
      closeDetailsBtn: document.getElementById('closeDetailsBtn'),
      detailsModelName: document.getElementById('detailsModelName'),
      detailsParams: document.getElementById('detailsParams'),
      detailsQuant: document.getElementById('detailsQuant'),
      detailsSize: document.getElementById('detailsSize'),
      detailsSpeed: document.getElementById('detailsSpeed'),
      detailsRam: document.getElementById('detailsRam'),
      detailsTier: document.getElementById('detailsTier'),
      detailsDescription: document.getElementById('detailsDescription'),
      detailsActions: document.getElementById('detailsActions'),
      
      // System
      systemStatus: document.getElementById('systemStatus'),
      toastContainer: document.getElementById('toastContainer')
    };
  }
  
  bindEvents() {
    // Tab navigation
    this.elements.tabButtons.forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.switchTab(tab);
      });
    });
    
    // Chat
    this.elements.sendBtn.addEventListener('click', () => this.sendMessage());
    this.elements.messageInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });
    this.elements.messageInput.addEventListener('input', () => this.autoResizeTextarea());
    
    // Model actions
    this.elements.unloadModelBtn.addEventListener('click', () => this.unloadModel());
    this.elements.openChatBtn.addEventListener('click', () => this.switchTab('chat'));
    
    // Download modal
    this.elements.cancelDownloadBtn.addEventListener('click', () => this.cancelDownload());
    
    // Details modal
    this.elements.closeDetailsBtn.addEventListener('click', () => this.closeDetails());
    
    // RAG
    this.elements.uploadZone.addEventListener('click', () => this.elements.fileInput.click());
    this.elements.uploadZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      this.elements.uploadZone.style.background = 'rgba(74, 124, 155, 0.1)';
    });
    this.elements.uploadZone.addEventListener('dragleave', () => {
      this.elements.uploadZone.style.background = '';
    });
    this.elements.uploadZone.addEventListener('drop', (e) => {
      e.preventDefault();
      this.elements.uploadZone.style.background = '';
      this.handleFileUpload(e.dataTransfer.files);
    });
    this.elements.fileInput.addEventListener('change', (e) => {
      this.handleFileUpload(e.target.files);
    });
    
    this.elements.ragSearchBtn.addEventListener('click', () => this.performRagSearch());
    
    // Close modals on backdrop click
    document.querySelectorAll('.modal').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.style.display = 'none';
      });
    });
  }
  
  // ===== TAB MANAGEMENT =====
  
  switchTab(tabName) {
    this.state.currentTab = tabName;
    
    // Update buttons
    this.elements.tabButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    
    // Update content
    this.elements.tabContents.forEach(content => {
      content.classList.remove('active');
    });
    document.getElementById(`${tabName}Tab`).classList.add('active');
  }
  
  // ===== WEBSOCKET =====
  
  connectWebSocket() {
    this.ws = new WebSocket(this.WS_URL);
    
    this.ws.onopen = () => {
      console.log('WebSocket connected');
    };
    
    this.ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      this.handleWebSocketMessage(data);
    };
    
    this.ws.onclose = () => {
      console.log('WebSocket disconnected, retrying...');
      setTimeout(() => this.connectWebSocket(), 3000);
    };
  }
  
  handleWebSocketMessage(data) {
    switch (data.type) {
      case 'init':
        if (data.currentModel) {
          this.state.loadedModel = data.loadedModel;
          this.state.currentModel = data.currentModel;
          this.updateLoadedModelUI();
        }
        break;
        
      case 'download_complete':
        this.handleDownloadComplete(data.modelId);
        break;
        
      case 'model_loaded':
        this.state.currentModel = data.model;
        this.state.loadedModel = data.model.id;
        this.updateLoadedModelUI();
        this.showToast(`${data.model.name} loaded successfully`, 'success');
        break;
        
      case 'model_unloaded':
        this.state.currentModel = null;
        this.state.loadedModel = null;
        this.updateLoadedModelUI();
        break;
    }
  }
  
  // ===== API METHODS =====
  
  async loadModels() {
    try {
      const response = await fetch('/api/models');
      const data = await response.json();
      this.state.models = data.models;
      this.renderModelLists();
    } catch (error) {
      this.showToast('Failed to load models', 'error');
    }
  }
  
  async startDownload(modelId) {
    try {
      const response = await fetch(`/api/models/download/${modelId}`, {
        method: 'POST'
      });
      const data = await response.json();
      
      if (data.status === 'started') {
        this.state.downloading = modelId;
        this.showDownloadModal(modelId);
        this.startDownloadTracking(modelId);
      }
    } catch (error) {
      this.showToast('Failed to start download', 'error');
    }
  }
  
  startDownloadTracking(modelId) {
    this.downloadInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/models/download/${modelId}/progress`);
        const data = await response.json();
        
        this.updateDownloadProgress(data.progress);
        
        if (!data.downloading || data.progress >= 100) {
          clearInterval(this.downloadInterval);
          if (data.installed) {
            setTimeout(() => this.closeDownloadModal(), 500);
            this.loadModels(); // Refresh list
          }
        }
      } catch (error) {
        console.error('Download tracking error:', error);
      }
    }, 500);
  }
  
  async cancelDownload() {
    if (this.state.downloading) {
      await fetch(`/api/models/download/${this.state.downloading}/cancel`, {
        method: 'POST'
      });
      clearInterval(this.downloadInterval);
      this.state.downloading = null;
      this.closeDownloadModal();
    }
  }
  
  async loadModel(modelId) {
    try {
      this.showToast('Loading model...', 'info');
      const response = await fetch(`/api/models/load/${modelId}`, {
        method: 'POST'
      });
      const data = await response.json();
      
      if (data.status === 'loading') {
        // Wait for WebSocket notification
      }
    } catch (error) {
      this.showToast('Failed to load model', 'error');
    }
  }
  
  async unloadModel() {
    try {
      await fetch('/api/models/unload', { method: 'POST' });
      // WebSocket will notify of state change
    } catch (error) {
      this.showToast('Failed to unload model', 'error');
    }
  }
  
  async sendMessage() {
    const message = this.elements.messageInput.value.trim();
    if (!message || !this.state.currentModel) return;
    
    // Add user message
    this.addMessage('user', message);
    this.elements.messageInput.value = '';
    this.autoResizeTextarea();
    
    // Show loading
    const loadingId = this.showLoading();
    
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: this.state.messages.slice(-10)
        })
      });
      
      document.getElementById(loadingId).remove();
      
      if (response.ok) {
        const data = await response.json();
        this.addMessage('assistant', data.response, {
          tokens: data.tokensGenerated,
          speed: data.tokensPerSecond,
          time: data.inferenceTime
        });
      } else {
        this.addMessage('system', 'Error: Failed to get response');
      }
    } catch (error) {
      document.getElementById(loadingId).remove();
      this.addMessage('system', 'Error: Connection failed');
    }
  }
  
  // ===== RAG METHODS (PLACEHOLDER) =====
  
  async handleFileUpload(files) {
    for (const file of files) {
      const formData = new FormData();
      formData.append('file', file);
      
      try {
        const response = await fetch('/api/rag/documents', {
          method: 'POST',
          body: formData
        });
        
        if (response.ok) {
          this.showToast(`Uploaded ${file.name}`, 'success');
          this.addDocumentToList(file.name);
        }
      } catch (error) {
        this.showToast(`Failed to upload ${file.name}`, 'error');
      }
    }
  }
  
  addDocumentToList(filename) {
    const emptyState = this.elements.documentList.querySelector('.empty-state');
    if (emptyState) emptyState.remove();
    
    const docItem = document.createElement('div');
    docItem.className = 'document-item';
    docItem.innerHTML = `
      <span class="doc-icon">📄</span>
      <span class="doc-name">${filename}</span>
      <span class="doc-status">Indexed (mock)</span>
    `;
    this.elements.documentList.appendChild(docItem);
  }
  
  async performRagSearch() {
    const query = this.elements.ragSearchInput.value.trim();
    if (!query) return;
    
    try {
      const response = await fetch('/api/rag/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query })
      });
      
      if (response.ok) {
        const data = await response.json();
        this.renderRagResults(data.results);
      }
    } catch (error) {
      this.showToast('Search failed', 'error');
    }
  }
  
  renderRagResults(results) {
    this.elements.ragResults.innerHTML = results.map(r => `
      <div class="rag-result">
        <p class="result-text">${r.chunk}</p>
        <div class="result-meta">
          <span class="result-source">${r.source}</span>
          <span class="result-score">Score: ${(r.score * 100).toFixed(0)}%</span>
        </div>
      </div>
    `).join('');
  }
  
  // ===== UI UPDATES =====
  
  renderModelLists() {
    const tiers = ['basic', 'premium', 'enterprise'];
    const containers = {
      basic: this.elements.basicModels,
      premium: this.elements.premiumModels,
      enterprise: this.elements.enterpriseModels
    };
    
    tiers.forEach(tier => {
      const models = this.state.models.filter(m => m.tier === tier);
      containers[tier].innerHTML = models.map(m => this.renderModelCard(m)).join('');
    });
    
    // Bind card events
    document.querySelectorAll('.model-card').forEach(card => {
      card.addEventListener('click', () => this.showModelDetails(card.dataset.modelId));
    });
  }
  
  renderModelCard(model) {
    const isLoaded = this.state.loadedModel === model.id;
    const statusBadge = model.installed 
      ? (isLoaded ? '<span class="badge loaded">Loaded</span>' : '<span class="badge installed">Installed</span>')
      : (model.downloading ? `<span class="badge downloading">${model.progress.toFixed(0)}%</span>` : '');
    
    return `
      <div class="model-card ${model.installed ? 'installed' : ''} ${model.downloading ? 'loading' : ''} ${isLoaded ? 'active' : ''}"
           data-model-id="${model.id}">
        <div class="model-card-header">
          <div>
            <div class="model-card-title">${model.name}</div>
            <span class="model-card-params">${model.parameters}</span>
          </div>
          ${statusBadge}
        </div>
        <div class="model-card-desc">${model.description}</div>
        <div class="model-card-footer">
          <span class="model-card-size">${model.size}</span>
          <div class="model-status">
            <span class="speed-indicator">${model.inferenceSpeed}</span>
          </div>
        </div>
      </div>
    `;
  }
  
  updateLoadedModelUI() {
    if (this.state.currentModel) {
      this.elements.currentModelCard.style.display = 'flex';
      this.elements.loadedModelName.textContent = this.state.currentModel.name;
      this.elements.loadedModelSpecs.textContent = 
        `${this.state.currentModel.parameters} • ${this.state.currentModel.inferenceSpeed}`;
      
      // Update chat tab
      this.elements.chatModelName.textContent = this.state.currentModel.name;
      this.elements.inputModelIndicator.textContent = this.state.currentModel.name;
      this.elements.messageInput.disabled = false;
      this.elements.sendBtn.disabled = false;
      this.elements.chatTabBtn.disabled = false;
      this.elements.chatBadge.style.display = 'none';
    } else {
      this.elements.currentModelCard.style.display = 'none';
      this.elements.chatModelName.textContent = 'None loaded';
      this.elements.inputModelIndicator.textContent = 'No model loaded';
      this.elements.messageInput.disabled = true;
      this.elements.sendBtn.disabled = true;
      this.elements.chatTabBtn.disabled = true;
    }
    
    // Refresh model cards
    this.renderModelLists();
  }
  
  showModelDetails(modelId) {
    const model = this.state.models.find(m => m.id === modelId);
    if (!model) return;
    
    this.elements.detailsModelName.textContent = model.name;
    this.elements.detailsParams.textContent = model.parameters;
    this.elements.detailsQuant.textContent = model.quantization;
    this.elements.detailsSize.textContent = model.size;
    this.elements.detailsSpeed.textContent = model.inferenceSpeed;
    this.elements.detailsRam.textContent = model.ramRequired;
    this.elements.detailsTier.textContent = model.tier;
    this.elements.detailsTier.className = `tier-badge ${model.tier}`;
    this.elements.detailsDescription.textContent = model.description;
    
    // Action buttons
    let actions = '';
    if (model.locked) {
      actions = '<button class="btn btn-secondary" disabled>Enterprise License Required</button>';
    } else if (model.installed) {
      if (this.state.loadedModel === model.id) {
        actions = '<button class="btn btn-secondary" onclick="app.unloadModel()">Unload</button>';
      } else {
        actions = `
          <button class="btn btn-secondary" onclick="app.deleteModel('${model.id}')">Delete</button>
          <button class="btn btn-primary" onclick="app.loadModel('${model.id}'); app.closeDetails();">Load Model</button>
        `;
      }
    } else if (model.downloading) {
      actions = '<button class="btn btn-secondary" disabled>Downloading...</button>';
    } else {
      actions = `<button class="btn btn-primary" onclick="app.startDownload('${model.id}'); app.closeDetails();">Download</button>`;
    }
    this.elements.detailsActions.innerHTML = actions;
    
    this.elements.modelDetailsModal.style.display = 'flex';
  }
  
  closeDetails() {
    this.elements.modelDetailsModal.style.display = 'none';
  }
  
  async deleteModel(modelId) {
    if (!confirm('Delete this model? It will need to be re-downloaded.')) return;
    
    try {
      await fetch(`/api/models/${modelId}`, { method: 'DELETE' });
      this.closeDetails();
      this.loadModels();
      this.showToast('Model deleted', 'success');
    } catch (error) {
      this.showToast('Failed to delete model', 'error');
    }
  }
  
  // ===== DOWNLOAD MODAL =====
  
  showDownloadModal(modelId) {
    const model = this.state.models.find(m => m.id === modelId);
    this.elements.downloadModelName.textContent = model.name;
    this.elements.downloadSize.textContent = model.size;
    this.elements.downloadProgress.style.width = '0%';
    this.elements.downloadPercent.textContent = '0%';
    this.elements.downloadModal.style.display = 'flex';
  }
  
  updateDownloadProgress(progress) {
    this.elements.downloadProgress.style.width = `${progress}%`;
    this.elements.downloadPercent.textContent = `${progress.toFixed(0)}%`;
  }
  
  closeDownloadModal() {
    this.elements.downloadModal.style.display = 'none';
    clearInterval(this.downloadInterval);
  }
  
  handleDownloadComplete(modelId) {
    this.closeDownloadModal();
    this.loadModels();
    this.showToast('Download complete!', 'success');
  }
  
  // ===== CHAT =====
  
  addMessage(role, content, meta = {}) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    let metaText = '';
    if (meta.tokens) {
      metaText = `${meta.tokens} tokens • ${meta.speed} • ${meta.time}ms`;
    }
    
    messageDiv.innerHTML = `
      <div class="message-bubble">${this.escapeHtml(content)}</div>
      ${metaText ? `<div class="message-meta">${metaText}</div>` : ''}
    `;
    
    this.elements.chatMessages.appendChild(messageDiv);
    this.scrollToBottom();
    
    this.state.messages.push({ role, content });
  }
  
  showLoading() {
    const id = 'loading-' + Date.now();
    const loadingDiv = document.createElement('div');
    loadingDiv.id = id;
    loadingDiv.className = 'message assistant';
    loadingDiv.innerHTML = `
      <div class="message-bubble">
        <span class="loading-spinner"></span>
      </div>
    `;
    this.elements.chatMessages.appendChild(loadingDiv);
    this.scrollToBottom();
    return id;
  }
  
  scrollToBottom() {
    this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
  }
  
  autoResizeTextarea() {
    const el = this.elements.messageInput;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 150) + 'px';
  }
  
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  // ===== SYSTEM STATUS =====
  
  startStatusPolling() {
    this.updateSystemStatus();
    setInterval(() => this.updateSystemStatus(), 5000);
  }
  
  async updateSystemStatus() {
    try {
      const response = await fetch('/api/system/status');
      const status = await response.json();
      
      this.state.systemStatus = status;
      
      // Update UI
      const statusText = this.elements.systemStatus.querySelector('.status-text');
      const indicator = this.elements.systemStatus.querySelector('.status-indicator');
      
      if (status.temperature > 70) {
        statusText.textContent = `Hot (${status.temperature}°C)`;
        indicator.style.background = 'var(--warning)';
      } else if (status.currentModel) {
        statusText.textContent = `Running ${status.currentModel.name}`;
        indicator.style.background = 'var(--success)';
      } else {
        statusText.textContent = 'Ready';
        indicator.style.background = 'var(--success)';
      }
    } catch (error) {
      const statusText = this.elements.systemStatus.querySelector('.status-text');
      statusText.textContent = 'Offline';
    }
  }
  
  // ===== UTILITIES =====
  
  showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    this.elements.toastContainer.appendChild(toast);
    
    setTimeout(() => {
      toast.style.animation = 'slideIn 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    }, 3000);
  }
}

// Initialize
const app = new PrivateAIApp();
```

### Step 3.4: PWA Manifest and Service Worker

`client/manifest.json`:

```json
{
  "name": "Private AI - Model Manager",
  "short_name": "PrivateAI",
  "description": "Local AI Model Manager - No cloud required",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#1E3A5F",
  "theme_color": "#1E3A5F",
  "orientation": "any",
  "icons": [
    {
      "src": "icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ],
  "categories": ["productivity", "utilities"],
  "screenshots": [
    {
      "src": "screenshot-models.png",
      "sizes": "1280x720",
      "type": "image/png",
      "form_factor": "wide"
    }
  ]
}
```

`client/sw.js`:

```javascript
const CACHE_NAME = 'private-ai-pilot-v1';
const APP_SHELL = [
  '/',
  '/index.html',
  '/styles.css',
  '/app.js',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cached) => cached || fetch(event.request))
  );
});
```

Create placeholder icons:

```bash
cd client
# Create simple colored squares as placeholder icons
convert -size 192x192 xc:'#1E3A5F' -pointsize 80 -fill white -gravity center -annotate +0+0 '🔒' icon-192.png
convert -size 512x512 xc:'#1E3A5F' -pointsize 200 -fill white -gravity center -annotate +0+0 '🔒' icon-512.png
```

If ImageMagick (`convert`) is not installed, use any placeholder PNGs at `192x192` and `512x512` so the manifest remains valid.

---

## Phase 4: Running the Pilot (10 minutes)

### Step 4.1: Start the Server

```bash
cd private-ai-pilot/server
npm install  # First time only
npm run dev
```

Server starts on `http://localhost:3000`

### Step 4.2: Access the PWA

1. Open browser to `http://localhost:3000`
2. You'll see the Model Manager interface
3. Click "Add to Home Screen" (Chrome/Edge) for PWA experience

### Step 4.3: Test the Workflow

1. **Models Tab**:
  - View Basic tier models (1B, 3B)
  - Click a model → See details
  - Click "Download" → Watch progress
  - When complete, "Load Model"
2. **Chat Tab**:
  - Enabled after loading model
  - Send messages → Get simulated responses
  - See inference metrics (tok/s)
3. **Documents Tab**:
  - Upload files (stored in `uploads/`)
  - Mock search returns dummy results
  - UI ready for real RAG integration

---

## Project Structure

```
private-ai-pilot/
├── server/
│   ├── index.js              # Main server (600 lines)
│   ├── package.json
│   └── state.json            # Saved state (auto-generated)
├── client/
│   ├── index.html            # PWA shell
│   ├── styles.css            # All styling (900 lines)
│   ├── app.js                # Application logic (800 lines)
│   ├── manifest.json         # PWA manifest
│   ├── icon-192.png          # PWA icons
│   └── icon-512.png
├── models/                   # Simulated model storage
├── uploads/                  # RAG document uploads
└── README.md
```

---

## Key Features Demonstrated


| Feature                 | Implementation                         | Status                     |
| ----------------------- | -------------------------------------- | -------------------------- |
| **Model Registry**      | Server-side JSON with 5 models         | Fully functional           |
| **Download Simulation** | Progress updates via polling/WebSocket | Fully functional           |
| **Load/Unload Models**  | Simulated VRAM loading delays          | Fully functional           |
| **Chat Interface**      | Simulated LLM responses                | Fully functional           |
| **Streaming Responses** | Server-sent events endpoint available  | Not yet wired into chat UI |
| **System Status**       | Simulated CPU/temp metrics             | Live updates               |
| **RAG UI**              | File upload + mock search              | UI ready                   |
| **PWA Features**        | Manifest + service worker on localhost | Installable                |


---

## Next Steps

### To Connect Real Hardware:

1. Replace simulated `/api/chat` with real llama.cpp proxy
2. Add real model download from HuggingFace
3. Connect WebSocket to actual Raspberry Pi

### To Add Real AI (in browser):

1. Add `transformers.js` dependency
2. Implement client-side inference for small models
3. Use WebGPU for acceleration

### To Complete RAG:

1. Add ChromaDB integration
2. Implement real document parsing (pdf-parse, mammoth)
3. Add embedding generation

---

**Result**: Fully functional software prototype for model management and chat, plus a document-workflow placeholder, demonstrating the Private AI experience without any hardware setup.