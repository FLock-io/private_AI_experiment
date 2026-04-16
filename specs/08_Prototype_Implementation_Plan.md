# v0 Prototype Implementation Plan

## Executive Summary

This document provides a **step-by-step guide** to building the v0 Private AI Appliance prototype, consisting of:

1. **Core Component**: Local LLM inference backend (llama.cpp + FastAPI)
2. **PWA Interface**: Progressive Web App for laptop/desktop browsers

**Goal**: A working end-to-end system demonstrating:

- Local AI inference (no cloud dependency)
- Zero-setup WiFi AP + captive portal
- Chat interface via browser (no app install)
- Basic voice input (optional)

**Estimated Build Time**: 4-6 hours  
**Hardware Required**: Raspberry Pi 5 8GB (or CM5 dev kit) + heatsink + microSD 128GB

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER'S LAPTOP/BROWSER                         │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │              Progressive Web App (PWA)                    │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐  │  │
│  │  │ Chat UI      │  │ Voice Input  │  │ Connection Guide │  │  │
│  │  │ (React/Vue)  │  │ (Web API)    │  │ (Captive Portal)│  │  │
│  │  └──────────────┘  └──────────────┘  └──────────────────┘  │  │
│  └──────────────────────────────────────────────────────────┘  │
│                           │                                      │
│                           │ HTTP/WebSocket (no internet needed) │
│                           │                                      │
└───────────────────────────┼──────────────────────────────────────┘
                            │ WiFi AP (192.168.4.1)
                            │
┌───────────────────────────┼──────────────────────────────────────┐
│                    PRIVATE AI APPLIANCE (Raspberry Pi 5)        │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │               Network Layer (Hostapd + DNSMASQ)           │   │
│  │         WiFi AP "PrivateAI-XXXX" + Captive Portal         │   │
│  └──────────────────────────────────────────────────────────┘   │
│                           │                                      │
│  ┌────────────────────────┼────────────────────────────────┐   │
│  │              API Server (FastAPI + Uvicorn)               │   │
│  │  ┌────────────┐  ┌────────────┐  ┌─────────────────────┐   │   │
│  │  │ /chat      │  │ /models    │  │ /health             │   │   │
│  │  │ /stream    │  │ /voice     │  │ /system/status      │   │   │
│  │  └────────────┘  └────────────┘  └─────────────────────┘   │   │
│  └────────────────────────┼────────────────────────────────┘   │
│                           │                                      │
│  ┌────────────────────────┼────────────────────────────────┐   │
│  │           AI Runtime (llama.cpp server)                   │   │
│  │    Model: Llama 3.2 3B (Q4_K_M) or 1B (Q4)               │   │
│  │    Port: 8081 (localhost only)                           │   │
│  └────────────────────────┼────────────────────────────────┘   │
│                           │                                      │
│  ┌────────────────────────┼────────────────────────────────┐   │
│  │              Voice Pipeline (whisper.cpp)                 │   │
│  │    Speech-to-Text via whisper.cpp CLI                     │   │
│  └──────────────────────────────────────────────────────────┘   │
│                                                                  │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │         Static File Server (Nginx or Python http.server)   │   │
│  │    Serves PWA files (index.html, JS, CSS, manifest)       │   │
│  └──────────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────────────┘
```

---

## Prerequisites

### Hardware


| Component      | Specification                          | Purpose             |
| -------------- | -------------------------------------- | ------------------- |
| Raspberry Pi 5 | 8GB RAM (minimum)                      | Main compute        |
| Heatsink       | Active cooling preferred               | Thermal management  |
| microSD Card   | 128GB, Class 10, A2 rated              | OS + models storage |
| USB-C Power    | 5V 5A (27W) official supply            | Reliable power      |
| USB Microphone | Any USB audio input (optional)         | Voice input         |
| WiFi Dongle    | Only if using Pi 4 (Pi 5 has built-in) | AP mode             |


### Software (on your development machine)

- Raspberry Pi Imager (for OS setup)
- SSH client (Terminal on macOS/Linux, PuTTY/Windows Terminal on Windows)
- Text editor (VS Code recommended)

---

## Phase 1: Base System Setup (30 minutes)

### Step 1.1: Flash Raspberry Pi OS

**Using Raspberry Pi Imager:**

1. Download and install [Raspberry Pi Imager](https://www.raspberrypi.com/software/)
2. Insert microSD card into your computer
3. Open Imager, select:
  - **Raspberry Pi Device**: Raspberry Pi 5
  - **Operating System**: Raspberry Pi OS Lite (64-bit) 
  - **Storage**: Your microSD card
4. Click **Next**, then **Edit Settings** (gear icon):
  - **General Tab**:
    - Set hostname: `private-ai-v0`
    - Enable SSH: ✓ Use password authentication
    - Set username/password: `pi` / `privateai2026`
    - Configure WiFi (for initial internet): Your home WiFi (optional, for setup only)
  - **Services Tab**:
    - Enable SSH: ✓
5. Click **Save**, then **Yes** to apply
6. Wait for flash to complete, eject SD card

### Step 1.2: First Boot and Initial Config

1. Insert microSD into Pi 5
2. Connect Pi to router via Ethernet (for initial setup internet)
3. Connect USB-C power
4. Wait 2-3 minutes for first boot
5. Find Pi IP address: Check router admin panel or use `ping private-ai-v0.local`
6. SSH into Pi:
  ```bash
   ssh pi@private-ai-v0.local
   # or using IP
   ssh pi@192.168.1.XXX
  ```

### Step 1.3: System Updates and Dependencies

Once logged in via SSH:

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install core dependencies
sudo apt install -y \
    build-essential \
    cmake \
    git \
    wget \
    python3 \
    python3-pip \
    python3-venv \
    libopenblas-dev \
    libssl-dev \
    nginx \
    hostapd \
    dnsmasq \
    iptables \
    ffmpeg \
    alsa-utils \
    libasound2-dev

# Set CPU governor to performance (for inference)
echo 'GOVERNOR="performance"' | sudo tee /etc/default/cpufrequtils
sudo systemctl enable cpufrequtils || true
```

### Step 1.4: Create Project Structure

```bash
# Create main project directory
mkdir -p ~/private-ai-v0/{backend,frontend,models,scripts}
cd ~/private-ai-v0

# Create virtual environment for Python
python3 -m venv venv
source venv/bin/activate

# Install Python dependencies
pip install fastapi uvicorn python-multipart pydantic

# Deactivate for now
deactivate
```

---

## Phase 2: LLM Backend Setup (45 minutes)

### Step 2.1: Build llama.cpp

```bash
cd ~
git clone https://github.com/ggerganov/llama.cpp.git

# Build with ARM NEON optimizations for Pi 5
cd llama.cpp
mkdir build && cd build
cmake .. -DLLAMA_NATIVE=OFF \
         -DLLAMA_ARM_NEON=ON \
         -DLLAMA_BUILD_SERVER=ON \
         -DCMAKE_BUILD_TYPE=Release

make -j4

# Verify build
ls -la bin/llama-server
ls -la bin/llama-cli
```

**Build time**: ~15-20 minutes on Pi 5

### Step 2.2: Download Model

```bash
# Create models directory
mkdir -p ~/private-ai-v0/models
cd ~/private-ai-v0/models

# Download Llama 3.2 3B (Q4_K_M) - good balance of speed/quality
wget https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf

# Verify download
ls -lh *.gguf
# Should show ~2.0GB for Q4_K_M

# Optional: Download 1B model for faster fallback
wget https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf
```

### Step 2.3: Test LLM Server

```bash
cd ~/llama.cpp/build/bin

# Start server with 3B model
./llama-server \
    -m ~/private-ai-v0/models/Llama-3.2-3B-Instruct-Q4_K_M.gguf \
    --port 8081 \
    --host 127.0.0.1 \
    -c 4096 \
    -n 512 \
    --temp 0.7

# In another SSH terminal, test:
curl http://127.0.0.1:8081/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
    "model": "llama-3.2-3b",
    "messages": [{"role": "user", "content": "Hello, are you running locally?"}]
  }'
```

**Expected**: JSON response with AI reply within 2-5 seconds.

**Stop the server** (Ctrl+C) after confirming it works.

---

## Phase 3: API Server Implementation (60 minutes)

### Step 3.1: Create FastAPI Backend

Create `~/private-ai-v0/backend/main.py`:

```python
#!/usr/bin/env python3
"""
Private AI v0 - API Server
Provides OpenAI-compatible API for local LLM
"""

import os
import json
import subprocess
import requests
from typing import Optional, List, Dict, Any, AsyncGenerator
from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.responses import StreamingResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
import uvicorn

# Configuration
LLAMA_SERVER_URL = "http://127.0.0.1:8081"
MODEL_PATH = os.path.expanduser("~/private-ai-v0/models/Llama-3.2-3B-Instruct-Q4_K_M.gguf")
FALLBACK_MODEL = os.path.expanduser("~/private-ai-v0/models/Llama-3.2-1B-Instruct-Q4_K_M.gguf")

app = FastAPI(
    title="Private AI v0",
    description="Local LLM API for Private AI Appliance",
    version="0.1.0"
)

# Enable CORS for PWA
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, restrict to PWA domain
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Data Models
class ChatMessage(BaseModel):
    role: str = Field(..., pattern="^(system|user|assistant)$")
    content: str

class ChatCompletionRequest(BaseModel):
    model: str = "local"
    messages: List[ChatMessage]
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(default=512, ge=1, le=4096)
    stream: bool = False
    top_p: float = Field(default=0.9, ge=0.0, le=1.0)

class ModelInfo(BaseModel):
    id: str
    object: str = "model"
    created: int
    owned_by: str

# Global state
llama_process = None

# Startup/Shutdown
@app.on_event("startup")
async def startup_event():
    global llama_process
    
    # Check if model exists
    if not os.path.exists(MODEL_PATH):
        print(f"WARNING: Model not found at {MODEL_PATH}")
        if os.path.exists(FALLBACK_MODEL):
            print(f"Using fallback model: {FALLBACK_MODEL}")
        else:
            raise RuntimeError("No model found! Please download a model first.")
    
    # Start llama-server subprocess
    model_to_use = MODEL_PATH if os.path.exists(MODEL_PATH) else FALLBACK_MODEL
    
    llama_process = subprocess.Popen([
        "/home/pi/llama.cpp/build/bin/llama-server",
        "-m", model_to_use,
        "--port", "8081",
        "--host", "127.0.0.1",
        "-c", "4096",
        "-n", "512",
        "--temp", "0.7"
    ], stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    
    # Wait for server to be ready
    import time
    time.sleep(3)
    print(f"Started llama-server with PID {llama_process.pid}")

@app.on_event("shutdown")
async def shutdown_event():
    global llama_process
    if llama_process:
        llama_process.terminate()
        print("Shutdown llama-server")

# Health Check
@app.get("/health")
async def health_check():
    try:
        # Check llama-server
        resp = requests.get(f"{LLAMA_SERVER_URL}/health", timeout=5)
        return {
            "status": "healthy",
            "llama_server": "running" if resp.status_code == 200 else "error",
            "version": "0.1.0"
        }
    except:
        return {
            "status": "degraded",
            "llama_server": "not responding",
            "version": "0.1.0"
        }

# System Status
@app.get("/system/status")
async def system_status():
    """Get system resource status"""
    import psutil
    
    return {
        "cpu_percent": psutil.cpu_percent(interval=1),
        "memory": {
            "total_gb": round(psutil.virtual_memory().total / 1e9, 2),
            "available_gb": round(psutil.virtual_memory().available / 1e9, 2),
            "percent": psutil.virtual_memory().percent
        },
        "temperature_c": get_cpu_temp(),
        "uptime_seconds": int(time.time() - psutil.boot_time())
    }

def get_cpu_temp():
    try:
        with open("/sys/class/thermal/thermal_zone0/temp", "r") as f:
            return round(int(f.read().strip()) / 1000, 1)
    except:
        return None

# List Models (OpenAI-compatible)
@app.get("/v1/models")
async def list_models():
    return {
        "object": "list",
        "data": [
            {
                "id": "llama-3.2-3b-local",
                "object": "model",
                "created": 1700000000,
                "owned_by": "private-ai"
            }
        ]
    }

# Chat Completions (OpenAI-compatible)
@app.post("/v1/chat/completions")
async def chat_completion(request: ChatCompletionRequest):
    """Non-streaming chat completion"""
    try:
        # Convert messages to llama.cpp format
        messages = [{"role": m.role, "content": m.content} for m in request.messages]
        
        payload = {
            "messages": messages,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "top_p": request.top_p,
            "stream": False
        }
        
        response = requests.post(
            f"{LLAMA_SERVER_URL}/v1/chat/completions",
            json=payload,
            timeout=120
        )
        
        return response.json()
        
    except requests.exceptions.Timeout:
        raise HTTPException(status_code=504, detail="LLM inference timeout")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Streaming Chat Completions
@app.post("/v1/chat/completions/stream")
async def chat_completion_stream(request: ChatCompletionRequest):
    """Streaming chat completion"""
    
    async def generate() -> AsyncGenerator[str, None]:
        messages = [{"role": m.role, "content": m.content} for m in request.messages]
        
        payload = {
            "messages": messages,
            "temperature": request.temperature,
            "max_tokens": request.max_tokens,
            "top_p": request.top_p,
            "stream": True
        }
        
        try:
            response = requests.post(
                f"{LLAMA_SERVER_URL}/v1/chat/completions",
                json=payload,
                stream=True,
                timeout=120
            )
            
            for line in response.iter_lines():
                if line:
                    decoded = line.decode('utf-8')
                    if decoded.startswith('data: '):
                        yield f"{decoded}\n\n"
                        
        except Exception as e:
            yield f"data: {{\"error\": \"{str(e)}\"}}\n\n"
    
    return StreamingResponse(generate(), media_type="text/event-stream")

# Simple chat endpoint (non-OpenAI format, easier for PWA)
@app.post("/chat")
async def simple_chat(request: Dict[str, Any]):
    """Simple chat endpoint for PWA"""
    message = request.get("message", "")
    history = request.get("history", [])
    
    messages = history + [{"role": "user", "content": message}]
    
    try:
        response = requests.post(
            f"{LLAMA_SERVER_URL}/v1/chat/completions",
            json={
                "messages": messages,
                "temperature": 0.7,
                "max_tokens": 512,
                "stream": False
            },
            timeout=120
        )
        
        result = response.json()
        assistant_message = result["choices"][0]["message"]["content"]
        
        return {
            "response": assistant_message,
            "tokens_used": result.get("usage", {}).get("total_tokens", 0),
            "finish_reason": result["choices"][0].get("finish_reason", "stop")
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import time
    uvicorn.run(app, host="0.0.0.0", port=8000)
```

### Step 3.2: Create Systemd Service

Create `~/private-ai-v0/backend/private-ai.service`:

```ini
[Unit]
Description=Private AI API Server
After=network.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/private-ai-v0
Environment=PATH=/home/pi/private-ai-v0/venv/bin
ExecStart=/home/pi/private-ai-v0/venv/bin/python /home/pi/private-ai-v0/backend/main.py
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
```

Install the service:

```bash
# Copy service file
sudo cp ~/private-ai-v0/backend/private-ai.service /etc/systemd/system/

# Enable and start
sudo systemctl daemon-reload
sudo systemctl enable private-ai
sudo systemctl start private-ai

# Check status
sudo systemctl status private-ai
```

**Check**: API should be running on port 8000:

```bash
curl http://localhost:8000/health
```

---

## Phase 4: PWA Frontend (60 minutes)

### Step 4.1: Create PWA Structure

```bash
mkdir -p ~/private-ai-v0/frontend/{css,js,icons}
cd ~/private-ai-v0/frontend
```

### Step 4.2: Create Manifest File

`~/private-ai-v0/frontend/manifest.json`:

```json
{
  "name": "Private AI",
  "short_name": "PrivateAI",
  "description": "Local AI - Your data never leaves the device",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#1E3A5F",
  "theme_color": "#1E3A5F",
  "icons": [
    {
      "src": "icons/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "icons/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

### Step 4.3: Create HTML Interface

`~/private-ai-v0/frontend/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="theme-color" content="#1E3A5F">
    <title>Private AI</title>
    <link rel="manifest" href="/manifest.json">
    <link rel="stylesheet" href="/css/style.css">
</head>
<body>
    <div id="app">
        <!-- Connection Guide (shown on first load) -->
        <div id="connection-guide" class="modal" style="display: none;">
            <div class="modal-content">
                <h2>Welcome to Private AI</h2>
                <p>Your personal AI that runs completely offline.</p>
                <div class="steps">
                    <div class="step">
                        <span class="step-num">1</span>
                        <span>Connect to WiFi: <strong>PrivateAI-XXXX</strong></span>
                    </div>
                    <div class="step">
                        <span class="step-num">2</span>
                        <span>Open browser, go to <strong>192.168.4.1</strong></span>
                    </div>
                    <div class="step">
                        <span class="step-num">3</span>
                        <span>Start chatting! No app download needed.</span>
                    </div>
                </div>
                <button id="close-guide">Got it!</button>
            </div>
        </div>

        <!-- Main Interface -->
        <header>
            <div class="logo">
                <span class="icon">🔒</span>
                <span>Private AI</span>
            </div>
            <div class="status">
                <span id="status-indicator" class="status-dot offline"></span>
                <span id="status-text">Connecting...</span>
            </div>
        </header>

        <main>
            <div id="chat-container">
                <div id="messages">
                    <div class="message system">
                        <div class="content">
                            Welcome to Private AI. Your conversations stay on this device and are never sent to the cloud.
                        </div>
                    </div>
                </div>
            </div>
        </main>

        <footer>
            <div id="input-area">
                <button id="voice-btn" title="Voice input">🎤</button>
                <textarea id="message-input" placeholder="Ask anything..." rows="1"></textarea>
                <button id="send-btn" title="Send">➤</button>
            </div>
            <div id="voice-status" style="display: none;">
                <span class="recording-indicator"></span>
                <span>Listening...</span>
                <button id="cancel-voice">Cancel</button>
            </div>
        </footer>
    </div>

    <script src="/js/app.js"></script>
</body>
</html>
```

### Step 4.4: Create CSS Styles

`~/private-ai-v0/frontend/css/style.css`:

```css
:root {
    --primary: #1E3A5F;
    --secondary: #4A7C9B;
    --accent: #E8A838;
    --bg: #F5F7FA;
    --text: #333;
    --light-text: #666;
    --border: #ddd;
    --user-msg: #E3F2FD;
    --ai-msg: #FFF;
    --system-msg: #E8F5E9;
}

* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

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

/* Header */
header {
    background: var(--primary);
    color: white;
    padding: 12px 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
    box-shadow: 0 2px 4px rgba(0,0,0,0.1);
}

.logo {
    display: flex;
    align-items: center;
    gap: 10px;
    font-size: 18px;
    font-weight: 600;
}

.logo .icon {
    font-size: 20px;
}

.status {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
}

.status-dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #ccc;
}

.status-dot.online {
    background: #4CAF50;
    box-shadow: 0 0 8px #4CAF50;
}

.status-dot.offline {
    background: #F44336;
}

/* Main Chat Area */
main {
    flex: 1;
    overflow-y: auto;
    padding: 20px;
}

#chat-container {
    max-width: 800px;
    margin: 0 auto;
}

#messages {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.message {
    display: flex;
    flex-direction: column;
    max-width: 85%;
    animation: fadeIn 0.3s ease;
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(10px); }
    to { opacity: 1; transform: translateY(0); }
}

.message.user {
    align-self: flex-end;
}

.message.assistant {
    align-self: flex-start;
}

.message.system {
    align-self: center;
    max-width: 90%;
}

.message .content {
    padding: 12px 16px;
    border-radius: 12px;
    line-height: 1.5;
    word-wrap: break-word;
}

.message.user .content {
    background: var(--user-msg);
    border-bottom-right-radius: 4px;
}

.message.assistant .content {
    background: var(--ai-msg);
    border: 1px solid var(--border);
    border-bottom-left-radius: 4px;
}

.message.system .content {
    background: var(--system-msg);
    font-size: 14px;
    color: var(--light-text);
    text-align: center;
}

.message .meta {
    font-size: 12px;
    color: var(--light-text);
    margin-top: 4px;
    padding: 0 4px;
}

.message.user .meta {
    align-self: flex-end;
}

/* Loading indicator */
.loading {
    display: flex;
    gap: 4px;
    padding: 12px 16px;
}

.loading span {
    width: 8px;
    height: 8px;
    background: var(--secondary);
    border-radius: 50%;
    animation: bounce 1.4s infinite ease-in-out both;
}

.loading span:nth-child(1) { animation-delay: -0.32s; }
.loading span:nth-child(2) { animation-delay: -0.16s; }

@keyframes bounce {
    0%, 80%, 100% { transform: scale(0); }
    40% { transform: scale(1); }
}

/* Footer / Input Area */
footer {
    background: white;
    border-top: 1px solid var(--border);
    padding: 16px 20px;
}

#input-area {
    max-width: 800px;
    margin: 0 auto;
    display: flex;
    gap: 12px;
    align-items: flex-end;
}

#message-input {
    flex: 1;
    padding: 12px 16px;
    border: 1px solid var(--border);
    border-radius: 20px;
    font-size: 16px;
    resize: none;
    max-height: 120px;
    font-family: inherit;
}

#message-input:focus {
    outline: none;
    border-color: var(--secondary);
}

#send-btn, #voice-btn {
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 50%;
    background: var(--primary);
    color: white;
    font-size: 18px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 0.2s;
}

#send-btn:hover, #voice-btn:hover {
    background: var(--secondary);
}

#send-btn:disabled {
    background: #ccc;
    cursor: not-allowed;
}

/* Voice Status */
#voice-status {
    max-width: 800px;
    margin: 0 auto;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px;
    background: #FFEBEE;
    border-radius: 8px;
}

.recording-indicator {
    width: 12px;
    height: 12px;
    background: #F44336;
    border-radius: 50%;
    animation: pulse 1s infinite;
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}

#cancel-voice {
    margin-left: auto;
    padding: 6px 12px;
    border: none;
    background: #ccc;
    border-radius: 4px;
    cursor: pointer;
}

/* Connection Guide Modal */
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
    background: white;
    padding: 32px;
    border-radius: 16px;
    max-width: 500px;
    width: 90%;
    text-align: center;
}

.modal-content h2 {
    color: var(--primary);
    margin-bottom: 16px;
}

.steps {
    text-align: left;
    margin: 24px 0;
}

.step {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 0;
    border-bottom: 1px solid var(--border);
}

.step:last-child {
    border-bottom: none;
}

.step-num {
    width: 28px;
    height: 28px;
    background: var(--primary);
    color: white;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: bold;
    font-size: 14px;
    flex-shrink: 0;
}

#close-guide {
    margin-top: 16px;
    padding: 12px 32px;
    background: var(--primary);
    color: white;
    border: none;
    border-radius: 8px;
    font-size: 16px;
    cursor: pointer;
}

/* Responsive */
@media (max-width: 600px) {
    main {
        padding: 12px;
    }
    
    .message {
        max-width: 95%;
    }
    
    footer {
        padding: 12px;
    }
}

/* Scrollbar styling */
::-webkit-scrollbar {
    width: 8px;
}

::-webkit-scrollbar-track {
    background: transparent;
}

::-webkit-scrollbar-thumb {
    background: #ccc;
    border-radius: 4px;
}

::-webkit-scrollbar-thumb:hover {
    background: #999;
}
```

### Step 4.5: Create JavaScript App Logic

`~/private-ai-v0/frontend/js/app.js`:

```javascript
/**
 * Private AI v0 - PWA Frontend
 * Connects to local API server
 */

const API_BASE_URL = '';  // Same origin (served from same host)

class PrivateAIApp {
    constructor() {
        this.messageHistory = [];
        this.isProcessing = false;
        this.init();
    }

    init() {
        this.cacheElements();
        this.bindEvents();
        this.checkConnection();
        this.loadFirstTimeGuide();
        
        // Register service worker for PWA
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('/js/sw.js')
                .then(reg => console.log('SW registered:', reg))
                .catch(err => console.log('SW registration failed:', err));
        }
    }

    cacheElements() {
        this.elements = {
            messages: document.getElementById('messages'),
            messageInput: document.getElementById('message-input'),
            sendBtn: document.getElementById('send-btn'),
            voiceBtn: document.getElementById('voice-btn'),
            statusDot: document.getElementById('status-indicator'),
            statusText: document.getElementById('status-text'),
            connectionGuide: document.getElementById('connection-guide'),
            closeGuide: document.getElementById('close-guide'),
            voiceStatus: document.getElementById('voice-status'),
            cancelVoice: document.getElementById('cancel-voice'),
        };
    }

    bindEvents() {
        // Send message
        this.elements.sendBtn.addEventListener('click', () => this.sendMessage());
        this.elements.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });

        // Auto-resize textarea
        this.elements.messageInput.addEventListener('input', () => {
            this.elements.messageInput.style.height = 'auto';
            this.elements.messageInput.style.height = Math.min(
                this.elements.messageInput.scrollHeight, 120
            ) + 'px';
        });

        // Voice input
        this.elements.voiceBtn.addEventListener('click', () => this.startVoiceInput());
        this.elements.cancelVoice.addEventListener('click', () => this.stopVoiceInput());

        // Guide close
        this.elements.closeGuide.addEventListener('click', () => {
            this.elements.connectionGuide.style.display = 'none';
            localStorage.setItem('guideShown', 'true');
        });
    }

    loadFirstTimeGuide() {
        if (!localStorage.getItem('guideShown')) {
            this.elements.connectionGuide.style.display = 'flex';
        }
    }

    async checkConnection() {
        try {
            const response = await fetch('/health', { 
                method: 'GET',
                headers: { 'Accept': 'application/json' }
            });
            
            if (response.ok) {
                const data = await response.json();
                this.setStatus(true, data.llama_server === 'running' ? 'Online' : 'Starting...');
            } else {
                this.setStatus(false, 'Connection Error');
            }
        } catch (error) {
            this.setStatus(false, 'Offline');
            // Retry in 5 seconds
            setTimeout(() => this.checkConnection(), 5000);
        }
    }

    setStatus(online, text) {
        this.elements.statusDot.className = `status-dot ${online ? 'online' : 'offline'}`;
        this.elements.statusText.textContent = text;
    }

    async sendMessage() {
        const message = this.elements.messageInput.value.trim();
        if (!message || this.isProcessing) return;

        // Clear input
        this.elements.messageInput.value = '';
        this.elements.messageInput.style.height = 'auto';

        // Add user message
        this.addMessage('user', message);
        this.messageHistory.push({ role: 'user', content: message });

        // Show loading
        this.isProcessing = true;
        this.elements.sendBtn.disabled = true;
        const loadingId = this.showLoading();

        try {
            const response = await fetch('/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    message: message,
                    history: this.messageHistory.slice(-10)  // Last 10 messages
                })
            });

            // Remove loading
            document.getElementById(loadingId).remove();

            if (response.ok) {
                const data = await response.json();
                this.addMessage('assistant', data.response);
                this.messageHistory.push({ role: 'assistant', content: data.response });
            } else {
                const error = await response.text();
                this.addMessage('system', 'Error: ' + error);
            }
        } catch (error) {
            document.getElementById(loadingId).remove();
            this.addMessage('system', 'Connection error. Please check if the AI device is powered on.');
            this.setStatus(false, 'Offline');
        } finally {
            this.isProcessing = false;
            this.elements.sendBtn.disabled = false;
        }
    }

    addMessage(role, content) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'content';
        
        // Basic markdown-like formatting
        let formattedContent = content
            .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.*?)\*/g, '<em>$1</em>')
            .replace(/`([^`]+)`/g, '<code style="background:#f4f4f4;padding:2px 4px;border-radius:3px;">$1</code>')
            .replace(/\n/g, '<br>');
        
        contentDiv.innerHTML = formattedContent;
        messageDiv.appendChild(contentDiv);

        // Add timestamp
        const metaDiv = document.createElement('div');
        metaDiv.className = 'meta';
        metaDiv.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        messageDiv.appendChild(metaDiv);

        this.elements.messages.appendChild(messageDiv);
        this.scrollToBottom();
    }

    showLoading() {
        const id = 'loading-' + Date.now();
        const loadingDiv = document.createElement('div');
        loadingDiv.id = id;
        loadingDiv.className = 'message assistant';
        loadingDiv.innerHTML = `
            <div class="content loading">
                <span></span><span></span><span></span>
            </div>
        `;
        this.elements.messages.appendChild(loadingDiv);
        this.scrollToBottom();
        return id;
    }

    scrollToBottom() {
        const main = document.querySelector('main');
        main.scrollTop = main.scrollHeight;
    }

    // Voice Input (using Web Speech API if available)
    startVoiceInput() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            alert('Voice input not supported in this browser. Please type your message.');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.lang = 'en-US';

        this.elements.voiceStatus.style.display = 'flex';

        this.recognition.onresult = (event) => {
            const transcript = Array.from(event.results)
                .map(result => result[0])
                .map(result => result.transcript)
                .join('');
            
            this.elements.messageInput.value = transcript;
        };

        this.recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            this.stopVoiceInput();
        };

        this.recognition.onend = () => {
            this.stopVoiceInput();
            // Auto-send if we got text
            if (this.elements.messageInput.value.trim()) {
                this.sendMessage();
            }
        };

        this.recognition.start();
    }

    stopVoiceInput() {
        if (this.recognition) {
            this.recognition.stop();
            this.recognition = null;
        }
        this.elements.voiceStatus.style.display = 'none';
    }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new PrivateAIApp();
});

// Check online status periodically
setInterval(() => {
    if (window.app) {
        window.app.checkConnection();
    }
}, 30000);
```

### Step 4.6: Create Service Worker

`~/private-ai-v0/frontend/js/sw.js`:

```javascript
/**
 * Service Worker for Private AI PWA
 * Enables offline functionality
 */

const CACHE_NAME = 'private-ai-v0';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/css/style.css',
    '/js/app.js',
    '/manifest.json'
];

// Install: Cache static assets
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(STATIC_ASSETS))
            .then(() => self.skipWaiting())
    );
});

// Activate: Clean old caches
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(cacheNames => {
                return Promise.all(
                    cacheNames
                        .filter(name => name !== CACHE_NAME)
                        .map(name => caches.delete(name))
                );
            })
            .then(() => self.clients.claim())
    );
});

// Fetch: Serve from cache or network
self.addEventListener('fetch', (event) => {
    const { request } = event;
    
    // Skip non-GET requests
    if (request.method !== 'GET') {
        return;
    }
    
    // Skip API calls - let them go to network
    if (request.url.includes('/chat') || request.url.includes('/health')) {
        return;
    }
    
    event.respondWith(
        caches.match(request)
            .then(cached => {
                // Return cached or fetch from network
                return cached || fetch(request)
                    .then(response => {
                        // Cache new static assets
                        if (response.ok && request.destination) {
                            const clone = response.clone();
                            caches.open(CACHE_NAME)
                                .then(cache => cache.put(request, clone));
                        }
                        return response;
                    });
            })
            .catch(() => {
                // Fallback for HTML requests
                if (request.mode === 'navigate') {
                    return caches.match('/index.html');
                }
            })
    );
});
```

### Step 4.7: Configure Nginx

Create `~/private-ai-v0/frontend/nginx.conf`:

```nginx
server {
    listen 80;
    server_name _;  # Catch all
    root /home/pi/private-ai-v0/frontend;
    index index.html;

    # Enable gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml;

    # PWA manifest and service worker - never cache
    location ~ ^/(manifest\.json|js/sw\.js)$ {
        expires -1;
        add_header Cache-Control 'no-store, no-cache, must-revalidate';
    }

    # Static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
        expires 1y;
        add_header Cache-Control 'public, immutable';
    }

    # API proxy to FastAPI backend
    location ~ ^/(health|chat|v1/|system/) {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        
        # Timeouts for long-running LLM requests
        proxy_connect_timeout 60s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
    }

    # Default - serve frontend
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Install Nginx config:

```bash
# Backup default nginx config
sudo cp /etc/nginx/sites-available/default /etc/nginx/sites-available/default.backup

# Copy our config
sudo cp ~/private-ai-v0/frontend/nginx.conf /etc/nginx/sites-available/default

# Test and reload
sudo nginx -t
sudo systemctl restart nginx
sudo systemctl enable nginx
```

---

## Phase 5: WiFi AP + Captive Portal (45 minutes)

### Step 5.1: Configure Hostapd (WiFi AP)

Create `~/private-ai-v0/scripts/setup-ap.sh`:

```bash
#!/bin/bash
# Setup WiFi Access Point for Private AI

# Generate unique SSID suffix from MAC
MAC_SUFFIX=$(cat /sys/class/net/wlan0/address | cut -d: -f4- | tr -d : | cut -c1-4)
SSID="PrivateAI-${MAC_SUFFIX}"

# Install hostapd and dnsmasq
sudo apt install -y hostapd dnsmasq

# Stop services initially
sudo systemctl stop hostapd
sudo systemctl stop dnsmasq

# Configure hostapd
sudo tee /etc/hostapd/hostapd.conf > /dev/null <<EOF
interface=wlan0
driver=nl80211
ssid=${SSID}
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=privateai2026
wpa_key_mgmt=WPA-PSK
wpa_pairwise=TKIP CCMP
rsn_pairwise=CCMP
ieee80211n=1
wme_enabled=1
EOF

# Point hostapd to config
sudo tee -a /etc/default/hostapd > /dev/null <<EOF
DAEMON_CONF="/etc/hostapd/hostapd.conf"
EOF

# Configure dnsmasq (DHCP + DNS)
sudo tee /etc/dnsmasq.conf > /dev/null <<EOF
interface=wlan0
dhcp-range=192.168.4.2,192.168.4.50,255.255.255.0,24h
domain=wlan
address=/private-ai.local/192.168.4.1
address=/private-ai/192.168.4.1
EOF

# Configure static IP for wlan0
sudo tee -a /etc/dhcpcd.conf > /dev/null <<EOF

# Private AI AP interface
interface wlan0
    static ip_address=192.168.4.1/24
    nohook wpa_supplicant
EOF

# Enable IP forwarding for optional internet sharing
sudo tee /etc/sysctl.d/routed-ap.conf > /dev/null <<EOF
net.ipv4.ip_forward=1
EOF

# Setup iptables for NAT (optional - allows sharing Pi's internet)
sudo iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE
sudo sh -c "iptables-save > /etc/iptables.ipv4.nat"

# Make iptables persistent
sudo tee /etc/rc.local > /dev/null <<'EOF'
#!/bin/bash -e
iptables-restore < /etc/iptables.ipv4.nat
exit 0
EOF
sudo chmod +x /etc/rc.local

# Start services
sudo systemctl unmask hostapd
sudo systemctl enable hostapd
sudo systemctl enable dnsmasq
sudo systemctl restart dhcpcd
sudo systemctl restart hostapd
sudo systemctl restart dnsmasq

echo "WiFi AP configured!"
echo "SSID: ${SSID}"
echo "Password: privateai2026"
echo "IP: 192.168.4.1"
```

Make it executable and run:

```bash
chmod +x ~/private-ai-v0/scripts/setup-ap.sh
sudo ~/private-ai-v0/scripts/setup-ap.sh
```

### Step 5.2: Configure Captive Portal

Create `~/private-ai-v0/frontend/captive.html`:

```html
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Private AI - Connected</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #1E3A5F 0%, #4A7C9B 100%);
            color: white;
            min-height: 100vh;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0;
            padding: 20px;
        }
        .container {
            background: rgba(255,255,255,0.1);
            backdrop-filter: blur(10px);
            padding: 40px;
            border-radius: 20px;
            max-width: 400px;
            text-align: center;
        }
        .icon { font-size: 64px; margin-bottom: 20px; }
        h1 { margin: 0 0 16px; font-size: 28px; }
        p { margin: 0 0 24px; line-height: 1.6; opacity: 0.9; }
        .button {
            display: inline-block;
            background: #E8A838;
            color: #1E3A5F;
            padding: 16px 40px;
            border-radius: 30px;
            text-decoration: none;
            font-weight: bold;
            font-size: 18px;
            transition: transform 0.2s;
        }
        .button:hover { transform: scale(1.05); }
        .features {
            text-align: left;
            margin: 24px 0;
            padding: 20px;
            background: rgba(255,255,255,0.1);
            border-radius: 12px;
        }
        .feature {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 8px 0;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="icon">🔒</div>
        <h1>Private AI Connected</h1>
        <p>Your personal AI assistant is ready. No cloud. No tracking. Your data stays on this device.</p>
        
        <div class="features">
            <div class="feature">
                <span>✓</span>
                <span>Completely offline - no internet needed</span>
            </div>
            <div class="feature">
                <span>✓</span>
                <span>Private conversations - data never leaves device</span>
            </div>
            <div class="feature">
                <span>✓</span>
                <span>No app install - works in browser</span>
            </div>
        </div>
        
        <a href="http://192.168.4.1/" class="button">Open Private AI</a>
    </div>
</body>
</html>
```

Configure Nginx for captive portal detection:

```bash
# Add to nginx config for common captive portal detection URLs
sudo tee /etc/nginx/sites-available/captive > /dev/null <<'EOF'
server {
    listen 80;
    server_name captive.apple.com www.google.com connectivitycheck.gstatic.com;
    
    location / {
        return 302 http://192.168.4.1/captive.html;
    }
}
EOF

# Enable it
sudo ln -sf /etc/nginx/sites-available/captive /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

---

## Phase 6: Final Integration & Testing (30 minutes)

### Step 6.1: Create Startup Script

`~/private-ai-v0/scripts/start-all.sh`:

```bash
#!/bin/bash
# Start all Private AI v0 services

echo "Starting Private AI v0..."

# Check if model exists
if [ ! -f ~/private-ai-v0/models/*.gguf ]; then
    echo "ERROR: No model found! Run: cd ~/private-ai-v0/models && wget [model-url]"
    exit 1
fi

# Start API server (if not already running via systemd)
if ! systemctl is-active --quiet private-ai; then
    echo "Starting API server..."
    sudo systemctl start private-ai
fi

# Ensure nginx is running
if ! systemctl is-active --quiet nginx; then
    echo "Starting web server..."
    sudo systemctl start nginx
fi

# Ensure WiFi AP is running
if ! systemctl is-active --quiet hostapd; then
    echo "Starting WiFi AP..."
    sudo systemctl start hostapd
    sudo systemctl start dnsmasq
fi

echo ""
echo "Private AI v0 is running!"
echo "WiFi: PrivateAI-XXXX (password: privateai2026)"
echo "Open browser and go to: http://192.168.4.1"
echo ""
echo "To check status: sudo systemctl status private-ai"
echo "To view logs: sudo journalctl -u private-ai -f"
```

```bash
chmod +x ~/private-ai-v0/scripts/start-all.sh
```

### Step 6.2: Create Status/Info Script

`~/private-ai-v0/scripts/status.sh`:

```bash
#!/bin/bash
# Check Private AI status

echo "=== Private AI v0 Status ==="
echo ""

echo "System:"
echo "  Temperature: $(vcgencmd measure_temp 2>/dev/null || echo 'N/A')"
echo "  Uptime: $(uptime -p)"
echo ""

echo "Services:"
for service in private-ai nginx hostapd dnsmasq; do
    status=$(systemctl is-active $service 2>/dev/null)
    echo "  $service: $status"
done
echo ""

echo "Network:"
ip addr show wlan0 2>/dev/null | grep "inet " | awk '{print "  WiFi AP IP:", $2}'
echo "  SSID: $(cat /etc/hostapd/hostapd.conf 2>/dev/null | grep '^ssid=' | cut -d= -f2)"
echo ""

echo "API Test:"
if curl -s http://localhost:8000/health > /dev/null; then
    echo "  API Server: OK"
    curl -s http://localhost:8000/health | python3 -m json.tool 2>/dev/null || true
else
    echo "  API Server: NOT RESPONDING"
fi
echo ""

echo "Models:"
ls -lh ~/private-ai-v0/models/*.gguf 2>/dev/null | awk '{print "  " $9 " (" $5 ")"}'
```

```bash
chmod +x ~/private-ai-v0/scripts/status.sh
```

### Step 6.3: Test End-to-End

1. **Reboot the Pi** to ensure all services start automatically:
  ```bash
   sudo reboot
  ```
2. **Wait 2-3 minutes** for all services to start
3. **Test from your laptop**:
  - Connect to WiFi: `PrivateAI-XXXX` (password: `privateai2026`)
  - Open browser, navigate to: `http://192.168.4.1`
  - You should see the PWA interface
4. **Send a test message**:
  - Type "Hello, are you running locally?"
  - Click send or press Enter
  - Should receive AI response within 2-5 seconds
5. **Check status on Pi**:
  ```bash
   ~/private-ai-v0/scripts/status.sh
  ```

---

## Project File Structure

```
/home/pi/private-ai-v0/
├── backend/
│   ├── main.py              # FastAPI server
│   └── private-ai.service   # Systemd service file
├── frontend/
│   ├── index.html           # Main PWA interface
│   ├── captive.html         # Captive portal landing
│   ├── manifest.json        # PWA manifest
│   ├── css/
│   │   └── style.css        # Styles
│   ├── js/
│   │   ├── app.js           # Frontend logic
│   │   └── sw.js            # Service worker
│   ├── icons/
│   │   ├── icon-192.png     # (create these)
│   │   └── icon-512.png
│   └── nginx.conf           # Nginx configuration
├── models/
│   └── Llama-3.2-3B-Instruct-Q4_K_M.gguf
├── scripts/
│   ├── setup-ap.sh          # WiFi AP setup
│   ├── start-all.sh         # Startup script
│   └── status.sh            # Status checker
├── venv/                    # Python virtual environment
└── llama.cpp/               # LLM runtime (cloned)
    └── build/
        └── bin/
            ├── llama-server
            └── llama-cli
```

---

## Quick Reference Commands

```bash
# Check all services
~/private-ai-v0/scripts/status.sh

# View API logs
sudo journalctl -u private-ai -f

# Restart API server
sudo systemctl restart private-ai

# Test API directly
curl http://localhost:8000/health

# Test LLM directly
curl -X POST http://localhost:8000/chat \
  -H "Content-Type: application/json" \
  -d '{"message":"Hello"}'

# Edit config
nano ~/private-ai-v0/backend/main.py

# Update model (download new one)
cd ~/private-ai-v0/models
wget [new-model-url]

# Rebuild llama.cpp (if needed)
cd ~/llama.cpp/build
make -j4

# WiFi AP control
sudo systemctl restart hostapd
sudo systemctl restart dnsmasq
```

---

## Troubleshooting

### Issue: API server won't start

**Check**: 

```bash
sudo journalctl -u private-ai -n 50
# Likely causes: model not downloaded, llama.cpp not built, port conflict
```

### Issue: WiFi AP not appearing

**Check**:

```bash
sudo systemctl status hostapd
sudo systemctl status dnsmasq
sudo hostapd -d /etc/hostapd/hostapd.conf  # Debug mode
```

### Issue: Slow responses (>10 seconds)

**Solutions**:

- Check temperature: `vcgencmd measure_temp`
- Switch to smaller model (1B instead of 3B)
- Reduce context size in `main.py` (change `-c 4096` to `-c 2048`)

### Issue: PWA not loading

**Check**:

```bash
sudo systemctl status nginx
sudo nginx -t  # Test config
# Check file permissions: ls -la ~/private-ai-v0/frontend/
```

### Issue: "Offline" showing in PWA

**Check**:

```bash
curl http://localhost:8000/health
# If working locally but PWA shows offline: check CORS settings in main.py
```

---

## Next Steps / v1 Improvements

After this v0 prototype is working:

1. **Add voice output** (TTS with piper)
2. **Add document upload/RAG** (Premium tier features)
3. **Add 24/7 agent mode** (scheduled tasks)
4. **Build enclosure** with power button, status LEDs
5. **Battery integration** with power management
6. **Mobile app packaging** (Capacitor/Cordova)
7. **Enterprise features** (audit logging, SIEM)

---

**Build Complete!** Your Private AI v0 should now be running. Connect via WiFi and test the chat interface.