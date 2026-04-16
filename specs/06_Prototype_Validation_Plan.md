# Prototype Validation Plan

## Executive Summary

This prototype validates **5 critical technical assumptions** for the Private AI Appliance before full-scale implementation:

1. **Inference Performance**: Can Raspberry Pi CM5 run Llama 3.2 3B at 25-35 tok/s?
2. **Thermal Reality**: Does sustained inference cause unacceptable throttling?
3. **Battery Life**: Do we achieve 2-4 hours active, weeks standby?
4. **Zero-Setup UX**: Does the PWA captive portal flow work seamlessly?
5. **RAG Feasibility** (Premium): Can ChromaDB + embeddings run on 16GB with acceptable latency?

**Prototype Timeline**: 2-3 weeks  
**Hardware Needed**: 1× Raspberry Pi 5 (CM5 dev kit substitute), 1× USB microphone, 1× power meter  
**Go/No-Go Decision**: Based on tok/s sustained >20, thermal stable <80°C, battery >2hrs, UX friction <5min

---

## 1. Prototype Goals

### 1.1 Validation Goals

1. **Validate inference performance on target hardware** - Confirm Llama 3.2 3B (Q4) achieves 20+ tok/s sustained on Raspberry Pi CM5-class hardware without thermal throttling below 15 tok/s
2. **Validate thermal design approach** - Measure temperature curves under sustained load, determine if passive cooling sufficient or active cooling required
3. **Validate battery life estimates** - Measure actual power consumption during inference, idle, sleep; confirm 2-4 hour active use achievable
4. **Validate zero-setup user experience** - Test WiFi AP mode + captive portal + PWA loading across iOS/Android/Desktop; identify friction points
5. **Validate RAG pipeline feasibility** (Premium tier) - Confirm document indexing (OCR → chunks → embeddings) and search perform within acceptable latency on 16GB system

### 1.2 Key Validation Points


| #   | Validation Point                                                | Risk if Invalid                 | Impact                            |
| --- | --------------------------------------------------------------- | ------------------------------- | --------------------------------- |
| 1   | **Sustained token rate** ≥20 tok/s at 75°C                      | User perception of "slow AI"    | Product value proposition fails   |
| 2   | **Thermal stability** - no throttling to <15 tok/s within 30min | Unusable for long sessions      | Hardware redesign required        |
| 3   | **Power consumption** - active <8W, sleep <1W                   | Battery life 1 hour or less     | Product positioning invalid       |
| 4   | **First-connect time** <3 min for non-technical user            | Zero-setup promise broken       | Marketing claims invalid          |
| 5   | **RAG search latency** <500ms with 10K chunks                   | Premium tier value questionable | RAG features may be cut           |
| 6   | **Voice accuracy** >80% WER in quiet environment                | Voice interface unreliable      | Feature disabled/fallback to text |
| 7   | **Cold boot to ready** <30 seconds                              | User abandonment at setup       | UX redesign required              |


---

## 2. Prototype Scope

### 2.1 Minimum Feature Set ("Steel Thread")

**Hardware**: Raspberry Pi 5 8GB (CM5 substitute) + heatsink + USB power meter + USB microphone

**Software Stack**:

1. **Base OS**: Raspberry Pi OS Lite (64-bit)
2. **AI Runtime**: llama.cpp (compiled for ARM NEON)
3. **Model**: Llama 3.2 3B GGUF Q4_K_M (primary), Llama 3.2 1B Q4 (fallback)
4. **Voice**: whisper.cpp (base model) for STT
5. **API**: Minimal FastAPI server (not full implementation)
6. **PWA**: Static HTML+JS (not full app), served via nginx
7. **RAG** (Premium test): ChromaDB + sentence-transformers (all-MiniLM-L6-v2)

**Explicitly NOT Included**:

- Full Skills System (MCP)
- 24/7 Agent Scheduler
- Full PWA features (document UI, complex state management)
- Advanced thermal management (just monitoring)
- Battery integration (measure at wall socket, calculate)
- Production packaging/enclosure

### 2.2 Test Cases

#### Test Case 1: Inference Performance Benchmark

**Objective**: Measure tok/s under various conditions  
**Setup**: Pi 5 with heatsink, ambient 22°C, Llama 3.2 3B Q4 loaded  
**Procedure**:

1. Generate 200 tokens, measure time, calculate tok/s (repeat 10x)
2. Run continuous generation for 30 minutes, measure tok/s every 5 minutes
3. Record CPU temperature curve throughout

**Success Criteria**:

- Initial tok/s ≥25
- Sustained (30min) tok/s ≥20
- Temperature never exceeds 80°C
- No throttling events observed

#### Test Case 2: Thermal Throttling Characterization

**Objective**: Find thermal limits and throttling behavior  
**Setup**: Same as Test 1, but with varying cooling configurations  
**Configurations Tested**:

- A: No heatsink (worst case)
- B: Passive heatsink only (target for Basic tier)
- C: Heatsink + 5V fan (target for Premium tier)

**Procedure**:

1. Run sustained inference for 60 minutes per configuration
2. Log temperature and tok/s every 30 seconds
3. Note any thermal throttling events (kernel logs)

**Success Criteria**:

- Config B (passive): Stable ≥20 tok/s for 30 min, temp <80°C
- Config C (active): Stable ≥25 tok/s for 60 min, temp <75°C

#### Test Case 3: Power Consumption & Battery Life Calculation

**Objective**: Validate power budgets  
**Setup**: Pi 5 with USB power meter (inline), battery simulation via calculation  
**Scenarios Tested**:

1. Cold boot sequence (power draw over time)
2. Idle (no inference, WiFi active)
3. Single inference burst (100 tokens)
4. Sustained inference (continuous for 10 min)
5. "Sleep" (CPU throttled, display off)
6. Document indexing (RAG - Premium test)

**Measurements**:

- Peak power draw
- Average power per scenario
- Calculate battery life: Battery Wh ÷ Average W

**Assumed Battery**: 5000mAh @ 3.7V = 18.5Wh (with 85% efficiency = 15.7Wh usable)  
**Success Criteria**:

- Active inference: 4-8W average → 2-4 hours (15.7Wh ÷ 4-8W = 2-4 hrs)
- Idle: <1W → >15 hours
- Sleep: <0.2W → >78 hours (3+ days)

#### Test Case 4: Zero-Setup UX Flow

**Objective**: Validate first-time user experience  
**Setup**: Pi 5 configured as WiFi AP, nginx serving minimal PWA  
**Test Users**: 3-5 non-technical users (friends/family, not engineers)  
**Test Devices**: iPhone, Android phone, Windows laptop, Mac laptop (at least one of each)

**Procedure**:

1. Hand user the Pi (powered on, LED indicating ready)
2. Ask them to "connect to this AI and ask it a question"
3. No instructions provided - observe natural behavior
4. Time each step:
  - Time to discover WiFi network
  - Time to connect to captive portal/auto-redirect
  - Time to see chat interface
  - Time to send first message
  - Time to receive first response

**Success Criteria**:

- 100% of users connect within 3 minutes unassisted
- 80% complete first chat interaction within 5 minutes
- No user asks "where do I download the app?" (PWA discovery clear)
- Friction points documented (if any)

#### Test Case 5: Voice Recognition Accuracy

**Objective**: Validate Whisper Base on ARM  
**Setup**: Pi 5, USB microphone (cheap $15 model), whisper.cpp  
**Test Phrases** (10 each):

1. "What is the weather today?"
2. "Set a timer for 10 minutes."
3. "Tell me a joke about computers."
4. "What is the capital of France?"
5. Technical: "Explain the difference between RAM and ROM."

**Environments**:

- Quiet room (40dB background)
- Moderate noise (TV on, 60dB)
- Noisy environment (kitchen, 70dB)

**Procedure**:

1. Record audio of tester speaking phrases
2. Run through whisper.cpp on Pi
3. Calculate Word Error Rate (WER) against ground truth

**Success Criteria**:

- Quiet: WER <20% (80% accuracy)
- Moderate: WER <35% (65% accuracy)
- Processing latency <3 seconds per 5-second clip

#### Test Case 6: RAG Pipeline Performance (Premium)

**Objective**: Validate end-to-end document → answer latency  
**Setup**: Pi 5 8GB (simulating 16GB by limiting other processes), ChromaDB  
**Test Documents**:

- 1× 10-page PDF (simple text)
- 1× 50-page PDF (complex layout with tables)
- 1× Image-based PDF (requires OCR)

**Procedure**:

1. Upload document → measure: upload time, OCR time, chunking time, embedding time, indexing time
2. Query with 5 questions per document → measure: embedding time, search time, context assembly time, LLM response time
3. Repeat with 10, 50, 100 documents in collection → measure search latency scaling

**Success Criteria**:

- Single document indexing: <60 seconds total
- Search latency (1K chunks): <200ms
- Search latency (10K chunks): <500ms
- End-to-end query (upload to answer): <5 minutes for new doc, <30 seconds for indexed doc

#### Test Case 7: Cold Boot to Ready Time

**Objective**: Validate boot performance  
**Setup**: Pi 5 with SSD, minimal OS + llama.cpp + FastAPI  
**Procedure**:

1. Power on, start timer
2. Wait for: OS boot, services start, model load, API ready
3. Make first API call successfully → stop timer

**Success Criteria**:

- Cold boot to API ready: <30 seconds
- First token generated: <45 seconds

---

## 3. Prototype Implementation Steps

### Step 1: Hardware Setup (Day 1)

**Objective**: Prepare test hardware environment

**Hardware Required**:

- Raspberry Pi 5 (8GB) with official power supply
- MicroSD card (32GB, Class 10) or USB SSD
- Heatsink (passive) + optional 40mm 5V fan
- USB power meter (inline, e.g., USB-C PD tester)
- USB microphone (cheap $10-20 model)
- Smartphone + laptop for UX testing
- Temperature probe or IR thermometer (optional, use `vcgencmd measure_temp`)

**Setup Commands**:

```bash
# 1. Flash Raspberry Pi OS Lite (64-bit) to SD card
# Download from raspberrypi.com/software

# 2. Enable SSH and configure WiFi on first boot
touch /boot/ssh
cat > /boot/wpa_supplicant.conf <<EOF
ctrl_interface=DIR=/var/run/wpa_supplicant GROUP=netdev
update_config=1
country=US

network={
    ssid="YourSetupWiFi"
    psk="YourPassword"
    key_mgmt=WPA-PSK
}
EOF

# 3. Boot and update
ssh pi@raspberrypi.local
sudo apt update && sudo apt upgrade -y
sudo apt install -y build-essential git python3-pip python3-venv nginx

# 4. Enable performance CPU governor (for consistent tests)
sudo apt install cpufrequtils
sudo systemctl enable cpufrequtils
sudo sed -i 's/GOVERNOR="ondemand"/GOVERNOR="performance"/' /etc/default/cpufrequtils
```

**Success Check**: `ssh` works, `vcgencmd measure_temp` returns temperature, `vcgencmd get_throttled` returns 0x0 (no throttling)

---

### Step 2: Install llama.cpp and Download Models (Day 1-2)

**Objective**: Build optimized llama.cpp for ARM and acquire test models

**Commands**:

```bash
# 1. Clone llama.cpp
git clone https://github.com/ggerganov/llama.cpp.git
cd llama.cpp

# 2. Build for ARM NEON (optimized for Pi 5)
make clean
LLAMA_NO_METAL=1 make -j4

# 3. Verify build
./llama-cli --version

# 4. Download test models
mkdir -p models
cd models

# Primary model: Llama 3.2 3B Q4_K_M (~1.8GB)
wget https://huggingface.co/bartowski/Llama-3.2-3B-Instruct-GGUF/resolve/main/Llama-3.2-3B-Instruct-Q4_K_M.gguf

# Fallback model: Llama 3.2 1B Q4 (if 3B too slow)
wget https://huggingface.co/bartowski/Llama-3.2-1B-Instruct-GGUF/resolve/main/Llama-3.2-1B-Instruct-Q4_K_M.gguf

# Verify downloads
ls -lh *.gguf
```

**Verification**:

```bash
# Quick smoke test
./llama-cli -m models/Llama-3.2-3B-Instruct-Q4_K_M.gguf -p "Hello" -n 50
# Should generate text without errors
```

---

### Step 3: Benchmark Script - Inference Performance (Day 2)

**Objective**: Create automated benchmark for tok/s measurement

**Script** (`benchmark_inference.py`):

```python
#!/usr/bin/env python3
"""Benchmark llama.cpp inference performance."""

import subprocess
import time
import json
import re
from datetime import datetime

def run_benchmark(model_path, prompt, n_tokens=200, n_runs=10):
    """Run inference benchmark and collect metrics."""
    results = []
    
    for run in range(n_runs):
        start_time = time.time()
        start_temp = get_cpu_temp()
        
        # Run llama-cli
        cmd = [
            "./llama-cli",
            "-m", model_path,
            "-p", prompt,
            "-n", str(n_tokens),
            "--no-display-prompt",
            "-ngl", "0"  # No GPU layers (CPU only)
        ]
        
        result = subprocess.run(cmd, capture_output=True, text=True)
        elapsed = time.time() - start_time
        end_temp = get_cpu_temp()
        
        # Parse output for tok/s if available, otherwise calculate
        tok_per_sec = n_tokens / elapsed
        
        results.append({
            "run": run + 1,
            "elapsed_seconds": elapsed,
            "tokens": n_tokens,
            "tok_per_sec": tok_per_sec,
            "start_temp_c": start_temp,
            "end_temp_c": end_temp,
            "throttled": check_throttle()
        })
        
        print(f"Run {run+1}: {tok_per_sec:.1f} tok/s, temp {start_temp}°C → {end_temp}°C")
        time.sleep(5)  # Cool down between runs
    
    return results

def get_cpu_temp():
    """Get CPU temperature."""
    result = subprocess.run(
        ["vcgencmd", "measure_temp"],
        capture_output=True, text=True
    )
    # Output: temp=45.6'C
    match = re.search(r'temp=([\d.]+)', result.stdout)
    return float(match.group(1)) if match else 0.0

def check_throttle():
    """Check if CPU is throttled."""
    result = subprocess.run(
        ["vcgencmd", "get_throttled"],
        capture_output=True, text=True
    )
    # Output: throttled=0x0 (none), 0x80000 (soft temp limit), 0x200000 (throttling)
    match = re.search(r'throttled=0x([0-9a-fA-F]+)', result.stdout)
    return match.group(1) if match else "unknown"

def sustained_test(model_path, duration_minutes=30):
    """Run sustained inference test."""
    print(f"\nRunning sustained test for {duration_minutes} minutes...")
    
    start_time = time.time()
    measurements = []
    
    while time.time() - start_time < duration_minutes * 60:
        temp = get_cpu_temp()
        throttled = check_throttle()
        
        # Quick 100-token generation to measure current performance
        cmd = [
            "./llama-cli",
            "-m", model_path,
            "-p", "Continue the story:",
            "-n", "100",
            "--no-display-prompt",
            "-ngl", "0"
        ]
        
        run_start = time.time()
        subprocess.run(cmd, capture_output=True)
        elapsed = time.time() - run_start
        tok_per_sec = 100 / elapsed
        
        measurements.append({
            "timestamp": time.time() - start_time,
            "tok_per_sec": tok_per_sec,
            "temp_c": temp,
            "throttled": throttled
        })
        
        elapsed_min = (time.time() - start_time) / 60
        print(f"[{elapsed_min:.1f}m] {tok_per_sec:.1f} tok/s, {temp:.1f}°C, throttle={throttled}")
        
        time.sleep(30)  # Measure every 30 seconds
    
    return measurements

if __name__ == "__main__":
    MODEL = "models/Llama-3.2-3B-Instruct-Q4_K_M.gguf"
    
    print("=== Burst Performance Test ===")
    burst_results = run_benchmark(MODEL, "Explain quantum computing:", n_tokens=200, n_runs=10)
    
    print("\n=== Sustained Performance Test ===")
    sustained_results = sustained_test(MODEL, duration_minutes=30)
    
    # Save results
    with open("benchmark_results.json", "w") as f:
        json.dump({
            "timestamp": datetime.now().isoformat(),
            "model": MODEL,
            "burst": burst_results,
            "sustained": sustained_results
        }, f, indent=2)
    
    print("\n=== Summary ===")
    avg_burst = sum(r["tok_per_sec"] for r in burst_results) / len(burst_results)
    avg_sustained = sum(m["tok_per_sec"] for m in sustained_results) / len(sustained_results)
    max_temp = max(m["temp_c"] for m in sustained_results)
    
    print(f"Average burst: {avg_burst:.1f} tok/s")
    print(f"Average sustained: {avg_sustained:.1f} tok/s")
    print(f"Max temperature: {max_temp:.1f}°C")
    print(f"Results saved to benchmark_results.json")
```

**Execution**:

```bash
chmod +x benchmark_inference.py
python3 benchmark_inference.py
```

---

### Step 4: Power Measurement Setup (Day 2)

**Objective**: Measure power consumption in various states

**Hardware**: USB-C PD power meter inline between Pi and power supply

**Script** (`measure_power.sh`):

```bash
#!/bin/bash
# Power measurement automation

echo "=== Power Measurement Script ==="
echo "Record readings from USB power meter manually"
echo ""

echo "1. IDLE (wait 2 min after boot)"
echo "   Expected: 2.5-3.5W"
read -p "Enter measured power (W): " IDLE_W

echo ""
echo "2. SINGLE INFERENCE (100 tokens)"
./llama-cli -m models/Llama-3.2-3B-Instruct-Q4_K_M.gguf -p "Hello" -n 100 --no-display-prompt &
echo "   Measure peak during generation..."
wait
read -p "Enter measured power (W): " SINGLE_W

echo ""
echo "3. SUSTAINED INFERENCE (continuous)"
echo "   Starting sustained load for 5 minutes..."
timeout 300 ./llama-cli -m models/Llama-3.2-3B-Instruct-Q4_K_M.gguf -p "Write a long story" -n 2000 --no-display-prompt &
echo "   Measure average during sustained run..."
wait
read -p "Enter measured average power (W): " SUSTAINED_W

echo ""
echo "4. SLEEP SIMULATION (CPU idle, no activity)"
sudo cpupower frequency-set -g powersave
echo "   Waiting 1 minute..."
sleep 60
read -p "Enter measured power (W): " SLEEP_W

echo ""
echo "=== Results ==="
echo "Idle: ${IDLE_W}W"
echo "Single inference: ${SINGLE_W}W (peak)"
echo "Sustained: ${SUSTAINED_W}W (average)"
echo "Sleep: ${SLEEP_W}W"

# Calculate battery life (5000mAh @ 3.7V = 18.5Wh, 85% efficient = 15.7Wh usable)
BATTERY_WH=15.7
IDLE_HOURS=$(echo "scale=1; $BATTERY_WH / $IDLE_W" | bc)
SUSTAINED_HOURS=$(echo "scale=1; $BATTERY_WH / $SUSTAINED_W" | bc)
SLEEP_HOURS=$(echo "scale=1; $BATTERY_WH / $SLEEP_W" | bc)

echo ""
echo "Calculated battery life (5000mAh):"
echo "Idle: ~${IDLE_HOURS} hours"
echo "Sustained inference: ~${SUSTAINED_HOURS} hours"
echo "Sleep: ~${SLEEP_HOURS} hours"
```

---

### Step 5: Minimal API Server (Day 3)

**Objective**: Create basic FastAPI server for UX testing

**File** (`minimal_api.py`):

```python
#!/usr/bin/env python3
"""Minimal API server for prototype UX testing."""

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional
import subprocess
import json
import os
from pathlib import Path

app = FastAPI(title="Private AI Prototype")

# Mount static files (minimal PWA)
app.mount("/", StaticFiles(directory="static", html=True), name="static")

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    model: str = "llama-3.2-3b"
    messages: List[ChatMessage]
    max_tokens: Optional[int] = 100
    stream: bool = False

class ChatResponse(BaseModel):
    id: str
    model: str
    choices: List[dict]

MODEL_PATHS = {
    "llama-3.2-3b": "models/Llama-3.2-3B-Instruct-Q4_K_M.gguf",
    "llama-3.2-1b": "models/Llama-3.2-1B-Instruct-Q4_K_M.gguf"
}

@app.get("/v1/models")
def list_models():
    return {
        "object": "list",
        "data": [
            {"id": "llama-3.2-3b", "object": "model"},
            {"id": "llama-3.2-1b", "object": "model"}
        ]
    }

@app.post("/v1/chat/completions")
def chat_completions(request: ChatRequest):
    model_path = MODEL_PATHS.get(request.model)
    if not model_path or not os.path.exists(model_path):
        raise HTTPException(status_code=400, detail=f"Model {request.model} not available")
    
    # Build prompt from messages
    prompt = build_prompt(request.messages)
    
    # Run llama-cli
    cmd = [
        "./llama-cli",
        "-m", model_path,
        "-p", prompt,
        "-n", str(request.max_tokens),
        "--no-display-prompt",
        "-ngl", "0"
    ]
    
    result = subprocess.run(cmd, capture_output=True, text=True)
    response_text = result.stdout.strip()
    
    return {
        "id": "chatcmpl-prototype",
        "object": "chat.completion",
        "created": 1234567890,
        "model": request.model,
        "choices": [{
            "index": 0,
            "message": {
                "role": "assistant",
                "content": response_text
            },
            "finish_reason": "stop"
        }]
    }

def build_prompt(messages: List[ChatMessage]) -> str:
    """Simple prompt builder."""
    # Just use the last user message for prototype
    for msg in reversed(messages):
        if msg.role == "user":
            return msg.content
    return "Hello"

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8080)
```

**Static PWA** (`static/index.html` minimal):

```html
<!DOCTYPE html>
<html>
<head>
    <title>Private AI Prototype</title>
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <style>
        body { font-family: sans-serif; max-width: 600px; margin: 20px auto; padding: 10px; }
        #messages { border: 1px solid #ccc; height: 400px; overflow-y: auto; padding: 10px; margin-bottom: 10px; }
        .message { margin: 10px 0; padding: 10px; border-radius: 5px; }
        .user { background: #e3f2fd; text-align: right; }
        .assistant { background: #f5f5f5; }
        #input-row { display: flex; gap: 10px; }
        #message-input { flex: 1; padding: 10px; }
        button { padding: 10px 20px; }
        #status { color: #666; font-size: 12px; margin-bottom: 10px; }
    </style>
</head>
<body>
    <h1>Private AI Prototype</h1>
    <div id="status">Connected to: <span id="model">Loading...</span></div>
    <div id="messages"></div>
    <div id="input-row">
        <input type="text" id="message-input" placeholder="Type a message..." autofocus>
        <button onclick="sendMessage()">Send</button>
    </div>

    <script>
        const API_URL = '/v1/chat/completions';
        
        async function loadModel() {
            const resp = await fetch('/v1/models');
            const data = await resp.json();
            document.getElementById('model').textContent = data.data[0]?.id || 'unknown';
        }
        
        async function sendMessage() {
            const input = document.getElementById('message-input');
            const content = input.value.trim();
            if (!content) return;
            
            // Add user message
            addMessage('user', content);
            input.value = '';
            
            // Get AI response
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    model: 'llama-3.2-3b',
                    messages: [{role: 'user', content: content}],
                    max_tokens: 100
                })
            });
            
            const data = await response.json();
            const reply = data.choices[0].message.content;
            addMessage('assistant', reply);
        }
        
        function addMessage(role, content) {
            const div = document.createElement('div');
            div.className = 'message ' + role;
            div.textContent = content;
            document.getElementById('messages').appendChild(div);
            document.getElementById('messages').scrollTop = 999999;
        }
        
        document.getElementById('message-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') sendMessage();
        });
        
        loadModel();
    </script>
</body>
</html>
```

**Setup WiFi AP Mode**:

```bash
# Install hostapd for AP mode
sudo apt install -y hostapd dnsmasq

# Configure static IP on WiFi interface
cat > /etc/dhcpcd.conf <<EOF
interface wlan0
    static ip_address=192.168.4.1/24
    nohook wpa_supplicant
EOF

# Configure dnsmasq (DHCP server)
cat > /etc/dnsmasq.conf <<EOF
interface=wlan0
dhcp-range=192.168.4.2,192.168.4.20,255.255.255.0,24h
dhcp-option=3,192.168.4.1
dhcp-option=6,192.168.4.1
address=/#/192.168.4.1
EOF

# Configure hostapd (AP)
cat > /etc/hostapd/hostapd.conf <<EOF
interface=wlan0
driver=nl80211
ssid=PrivateAI-Test
hw_mode=g
channel=7
wmm_enabled=0
macaddr_acl=0
auth_algs=1
ignore_broadcast_ssid=0
wpa=2
wpa_passphrase=test123456
wpa_key_mgmt=WPA-PSK
rsn_pairwise=CCMP
EOF

# Enable hostapd
echo 'DAEMON_CONF="/etc/hostapd/hostapd.conf"' | sudo tee -a /etc/default/hostapd

# Start services
sudo systemctl unmask hostapd
sudo systemctl enable hostapd
sudo systemctl enable dnsmasq

# Reboot to apply
sudo reboot
```

---

### Step 6: Voice Recognition Setup (Day 3-4)

**Objective**: Test Whisper STT on ARM

**Commands**:

```bash
# Clone and build whisper.cpp
cd ~
git clone https://github.com/ggerganov/whisper.cpp.git
cd whisper.cpp
make clean
make -j4

# Download base model (~74MB)
bash models/download-ggml-base.sh

# Test with sample
# Create test audio or use sample
arecord -d 5 -f cd -t wav test_audio.wav
./main -m models/ggml-base.bin -f test_audio.wav --language en
```

**Benchmark Script** (`benchmark_voice.py`):

```python
#!/usr/bin/env python3
"""Benchmark Whisper STT."""

import subprocess
import time
import json
from pathlib import Path

def benchmark_stt(audio_file, model="models/ggml-base.bin"):
    """Benchmark STT latency and quality."""
    
    start = time.time()
    
    # Run whisper.cpp
    result = subprocess.run(
        ["./main", "-m", model, "-f", audio_file, "--language", "en"],
        capture_output=True,
        text=True,
        cwd="~/whisper.cpp"
    )
    
    elapsed = time.time() - start
    
    # Parse output
    transcription = result.stdout.strip()
    
    return {
        "audio_duration_seconds": 5,  # Known
        "processing_seconds": elapsed,
        "transcription": transcription,
        "real_time_factor": elapsed / 5
    }

# Test with recorded samples
if __name__ == "__main__":
    results = []
    
    test_phrases = [
        "What is the weather today",
        "Set a timer for ten minutes",
        "Tell me a joke about computers"
    ]
    
    for phrase in test_phrases:
        print(f"\nTesting: '{phrase}'")
        print("Recording 5 seconds...")
        
        # Record (requires arecord)
        subprocess.run([
            "arecord", "-d", "5", "-f", "cd", "-t", "wav", "/tmp/test.wav"
        ])
        
        # Transcribe
        result = benchmark_stt("/tmp/test.wav")
        results.append({"phrase": phrase, **result})
        
        print(f"  RTF: {result['real_time_factor']:.2f}x")
        print(f"  Transcription: {result['transcription']}")
    
    # Calculate WER (word error rate) - manual comparison
    print("\n=== Manual WER Calculation ===")
    print("Compare transcriptions to ground truth phrases above")
    print("WER = (substitutions + deletions + insertions) / total words")
    
    with open("voice_benchmark.json", "w") as f:
        json.dump(results, f, indent=2)
```

---

### Step 7: RAG Pipeline Prototype (Day 4-5) [Premium Test]

**Objective**: Validate document indexing and search on ARM

**Setup**:

```bash
# Install ChromaDB and embedding dependencies
pip3 install chromadb sentence-transformers pytesseract pdf2image

# Install Tesseract OCR
sudo apt install -y tesseract-ocr tesseract-ocr-eng poppler-utils

# Download test PDF (or create simple one)
# Use any sample PDF or: echo "Test content for OCR" | libreoffice --headless --convert-to pdf
```

**RAG Prototype Script** (`rag_prototype.py`):

```python
#!/usr/bin/env python3
"""RAG pipeline prototype for validation."""

import chromadb
from sentence_transformers import SentenceTransformer
import pytesseract
from pdf2image import convert_from_path
from pathlib import Path
import time
import json

class RAGPrototype:
    def __init__(self):
        # Initialize ChromaDB (in-memory for prototype, or persistent)
        self.client = chromadb.Client()
        self.collection = self.client.create_collection("test_docs")
        
        # Load embedding model (all-MiniLM-L6-v2 = 384 dimensions, ~80MB)
        print("Loading embedding model...")
        start = time.time()
        self.embedder = SentenceTransformer('all-MiniLM-L6-v2')
        print(f"Model loaded in {time.time() - start:.1f}s")
        
    def process_pdf(self, pdf_path: Path):
        """Full pipeline: OCR → chunks → embeddings → index."""
        print(f"\nProcessing {pdf_path}...")
        total_start = time.time()
        
        # 1. OCR
        print("  Converting PDF to images...")
        start = time.time()
        images = convert_from_path(pdf_path, dpi=200)
        print(f"  Conversion: {time.time() - start:.1f}s")
        
        print("  Running OCR...")
        start = time.time()
        texts = []
        for i, image in enumerate(images):
            text = pytesseract.image_to_string(image)
            texts.append(text)
            print(f"    Page {i+1}/{len(images)} done")
        full_text = "\n\n".join(texts)
        print(f"  OCR: {time.time() - start:.1f}s")
        
        # 2. Chunking (simple paragraph split)
        print("  Chunking...")
        start = time.time()
        chunks = self._chunk_text(full_text, chunk_size=512, overlap=50)
        print(f"  Chunks: {len(chunks)} in {time.time() - start:.1f}s")
        
        # 3. Embeddings
        print("  Generating embeddings...")
        start = time.time()
        embeddings = self.embedder.encode(chunks, show_progress_bar=True)
        print(f"  Embeddings: {time.time() - start:.1f}s")
        
        # 4. Index in ChromaDB
        print("  Indexing in ChromaDB...")
        start = time.time()
        doc_id = pdf_path.stem
        self.collection.add(
            ids=[f"{doc_id}_{i}" for i in range(len(chunks))],
            documents=chunks,
            embeddings=embeddings.tolist(),
            metadatas=[{"source": pdf_path.name, "chunk": i} for i in range(len(chunks))]
        )
        print(f"  Indexing: {time.time() - start:.1f}s")
        
        total_time = time.time() - total_start
        print(f"  TOTAL: {total_time:.1f}s for {len(chunks)} chunks")
        
        return {
            "document": pdf_path.name,
            "pages": len(images),
            "chunks": len(chunks),
            "total_seconds": total_time
        }
    
    def _chunk_text(self, text: str, chunk_size: int, overlap: int) -> list:
        """Simple chunking by words."""
        words = text.split()
        chunks = []
        for i in range(0, len(words), chunk_size - overlap):
            chunk = words[i:i + chunk_size]
            chunks.append(" ".join(chunk))
        return chunks
    
    def search(self, query: str, top_k: int = 5):
        """Search documents."""
        print(f"\nSearching: '{query}'")
        
        # Embed query
        start = time.time()
        query_embedding = self.embedder.encode([query])
        embed_time = time.time() - start
        print(f"  Query embedding: {embed_time:.3f}s")
        
        # Search
        start = time.time()
        results = self.collection.query(
            query_embeddings=query_embedding.tolist(),
            n_results=top_k
        )
        search_time = time.time() - start
        print(f"  Vector search: {search_time:.3f}s")
        
        print(f"  Total: {embed_time + search_time:.3f}s")
        print(f"  Results: {len(results['documents'][0])}")
        
        return {
            "query": query,
            "embedding_time_ms": embed_time * 1000,
            "search_time_ms": search_time * 1000,
            "total_time_ms": (embed_time + search_time) * 1000,
            "results": results['documents'][0]
        }

if __name__ == "__main__":
    rag = RAGPrototype()
    
    # Process test documents
    test_docs = ["test1.pdf", "test2.pdf", "test3.pdf"]  # Create these
    process_results = []
    
    for doc in test_docs:
        if Path(doc).exists():
            result = rag.process_pdf(Path(doc))
            process_results.append(result)
    
    # Search tests
    test_queries = [
        "payment terms",
        "contract deadline",
        "liability clause"
    ]
    search_results = []
    
    for query in test_queries:
        result = rag.search(query)
        search_results.append(result)
    
    # Save results
    with open("rag_benchmark.json", "w") as f:
        json.dump({
            "processing": process_results,
            "search": search_results
        }, f, indent=2)
    
    print("\n=== RAG Prototype Complete ===")
    print("Results saved to rag_benchmark.json")
```

---

### Step 8: UX Testing Protocol (Day 5-6)

**Objective**: Run zero-setup UX tests with real users

**Materials Needed**:

- Prototype Pi with AP mode configured (SSID: `PrivateAI-Test`, password: `test123456`)
- Stopwatch/timer
- Observation form (see below)
- Test devices: iPhone, Android, Windows laptop, MacBook

**Test Protocol**:

1. **Setup**: Place powered-on Pi in neutral location (table)
2. **Instructions to user**: *"This is a new AI device. Try to connect to it and ask it a question. No hints."*
3. **Observer actions**:
  - Do NOT help unless 5 minutes pass with no progress
  - Time each phase: discovery, connect, chat interface, first response
  - Note any confusion, errors, workarounds
  - Record success/failure at each phase

**Observation Form**:

```
Tester: ___  Device: iPhone/Android/Win/Mac
Date: ___  Time: ___

PHASE 1 - DISCOVER
[  ] Found WiFi "PrivateAI-Test" within 30s
[  ] Connected successfully
Time: ___ seconds
Notes: 

PHASE 2 - LOAD
[  ] Auto-redirected or found interface
[  ] Chat UI loaded
Time to UI: ___ seconds
Notes:

PHASE 3 - INTERACT
[  ] Successfully sent message
[  ] Received AI response
Time to first response: ___ seconds
Notes:

FRUSTRATION POINTS:
1. 
2.

SUGGESTIONS:

OVERALL SUCCESS: [ ] Full [ ] Partial [ ] Failed
TOTAL TIME: ___ minutes
```

---

### Step 9: Data Collection & Analysis (Day 6-7)

**Objective**: Compile all measurements, make go/no-go decision

**Results Template** (`prototype_results.md`):

```markdown
# Prototype Validation Results
Date: [DATE]
Tester: [NAME]
Hardware: Raspberry Pi 5 8GB + [heatsink/fan]

## Test 1: Inference Performance
- Model: Llama 3.2 3B Q4_K_M
- Average burst tok/s: [X.X]
- Average sustained tok/s (30min): [X.X]
- Temperature max: [XX]°C
- Throttling events: [N]
- **PASS/FAIL**: 

## Test 2: Thermal Characterization
- Configuration: [passive/fan]
- Stable tok/s after 30min: [X.X]
- Peak temperature: [XX]°C
- Throttling observed: [Y/N]
- **PASS/FAIL**:

## Test 3: Power & Battery
- Idle power: [X.X]W
- Active power (burst): [X.X]W
- Active power (sustained): [X.X]W
- Sleep power: [X.X]W
- Calculated battery life: [X] hours
- **PASS/FAIL**:

## Test 4: Zero-Setup UX
- Tester 1: [device, time, success/fail]
- Tester 2: [device, time, success/fail]
- Friction points: [list]
- **PASS/FAIL**:

## Test 5: Voice Recognition
- Quiet WER: [X]%
- Moderate WER: [X]%
- Latency: [X.X]s
- **PASS/FAIL**:

## Test 6: RAG Pipeline
- 10-page PDF indexing time: [X]s
- Search latency (1K chunks): [X]ms
- Search latency (10K chunks): [X]ms
- **PASS/FAIL**:

## OVERALL GO/NO-GO
[GO / NO-GO / CONDITIONAL]

Blockers (if NO-GO):
1. 

Recommendations:
1. 
```

---

## 4. Acceptance Criteria

### 4.1 Functional Validation


| Test | Feature                | Criteria                                    | Status            |
| ---- | ---------------------- | ------------------------------------------- | ----------------- |
| 1    | Inference Performance  | ≥20 tok/s sustained for 30 minutes          | [ ] PASS [ ] FAIL |
| 2    | Thermal Stability      | No throttling below 15 tok/s, temp <80°C    | [ ] PASS [ ] FAIL |
| 3    | Power Consumption      | Active 4-8W, calculated battery >2hrs       | [ ] PASS [ ] FAIL |
| 4    | Zero-Setup UX          | 100% users connect <3min, 80% complete chat | [ ] PASS [ ] FAIL |
| 5    | Voice Accuracy         | Quiet WER <20%, Moderate WER <35%           | [ ] PASS [ ] FAIL |
| 6    | Cold Boot Time         | <45 seconds to first token                  | [ ] PASS [ ] FAIL |
| 7    | RAG Indexing (Premium) | <60s for 10-page PDF                        | [ ] PASS [ ] FAIL |
| 8    | RAG Search (Premium)   | <500ms for 10K chunks                       | [ ] PASS [ ] FAIL |


### 4.2 Performance Validation


| Metric               | Threshold          | Measured | Status            |
| -------------------- | ------------------ | -------- | ----------------- |
| Burst tok/s          | ≥25                | [ ]      | [ ] PASS [ ] FAIL |
| Sustained tok/s      | ≥20                | [ ]      | [ ] PASS [ ] FAIL |
| Token latency (TTFT) | <2s                | [ ]      | [ ] PASS [ ] FAIL |
| Temperature rise     | <30°C over ambient | [ ]      | [ ] PASS [ ] FAIL |
| Sleep power          | <1W                | [ ]      | [ ] PASS [ ] FAIL |
| UX friction time     | <5 min total       | [ ]      | [ ] PASS [ ] FAIL |
| Voice latency        | <3s                | [ ]      | [ ] PASS [ ] FAIL |
| RAG end-to-end       | <30s (indexed doc) | [ ]      | [ ] PASS [ ] FAIL |


### 4.3 Stability Validation


| Test                | Duration               | Behavior                 | Status            |
| ------------------- | ---------------------- | ------------------------ | ----------------- |
| Sustained inference | 60 min                 | No crashes, no OOM       | [ ] PASS [ ] FAIL |
| Thermal cycling     | 3x hot/cold cycles     | Performance consistent   | [ ] PASS [ ] FAIL |
| Memory pressure     | Continuous 4 hrs       | No memory leaks observed | [ ] PASS [ ] FAIL |
| Database operations | 1000 conversation CRUD | No corruption            | [ ] PASS [ ] FAIL |
| RAG scaling         | Up to 10K chunks       | Query time <2x baseline  | [ ] PASS [ ] FAIL |


---

## 5. Expected Outputs

### 5.1 Artifacts Produced

1. `**benchmark_results.json**` - Inference performance data (burst + sustained)
2. `**thermal_profile.csv**` - Temperature and throttling logs over time
3. `**power_measurements.txt**` - Power consumption by scenario
4. `**battery_life_calculations.md**` - Battery life projections
5. `**ux_test_observations.md**` - User testing notes and timings
6. `**voice_benchmark.json**` - WER calculations and latency
7. `**rag_benchmark.json**` - Indexing and search timings
8. `**prototype_results.md**` - Compiled summary with go/no-go
9. **Video/photos** (optional) - UX test recordings for stakeholder review

### 5.2 Decisions Enabled

Based on results, we will decide:


| Aspect       | Decision Options                                                         |
| ------------ | ------------------------------------------------------------------------ |
| **Hardware** | Proceed with Pi CM5 / Need active cooling / Consider RK3588 instead      |
| **Model**    | Llama 3.2 3B OK / Fallback to 1B / Upgrade to 8B for Premium             |
| **Thermal**  | Passive cooling sufficient / Require heatsink + fan / Redesign enclosure |
| **Battery**  | 5000mAh sufficient / Need 10000mAh / Marketing claims adjustment         |
| **UX**       | Zero-setup works / Need onboarding flow / PWA needs simplification       |
| **Voice**    | Whisper Base acceptable / Need Whisper Small / Disable voice for v1      |
| **RAG**      | Full RAG viable / Simplified RAG / Delay to v2                           |


---

## 6. Risk Notes

### 6.1 Prototype Risks


| Risk                            | Likelihood | Impact | Mitigation                                                                          |
| ------------------------------- | ---------- | ------ | ----------------------------------------------------------------------------------- |
| **Pi 5 ≠ CM5 performance**      | Medium     | High   | Document differences; if Pi 5 fails, CM5 likely worse (less power/thermal headroom) |
| **Heatsink inadequate**         | Medium     | High   | Have active cooling ready to test as fallback                                       |
| **Sample size too small**       | Medium     | Medium | Document that 3-5 users is directional only, not statistically significant          |
| **Test environment artificial** | Low        | Medium | Note lab vs. real-world differences in report                                       |
| **Missing dependencies**        | Low        | Low    | Build script checks dependencies before long runs                                   |
| **RAG model too slow**          | Medium     | High   | Have smaller embedding model (384d) ready as fallback                               |
| **USB mic poor quality**        | Medium     | Medium | Use decent $20 mic; note consumer may vary                                          |


### 6.2 Go/No-Go Decision Framework

**Automatic GO if**:

- ≥20 tok/s sustained AND
- <80°C max temp AND
- ≥2 hour calculated battery AND
- ≥60% UX success rate

**Automatic NO-GO if**:

- <15 tok/s sustained OR
- Throttling drops <15 tok/s within 10 minutes OR
- <1 hour calculated battery OR
- 0% UX success rate (fundamental flaw)

**CONDITIONAL requires further investigation**:

- 15-20 tok/s (marginal, investigate optimization)
- 80-85°C (consider active cooling mandatory)
- 1-2 hour battery (marketing adjustment needed)
- 40-60% UX success (UX iteration needed)

---

## 7. Items to Confirm

1. **Hardware procurement**: Do we have budget for Pi 5, heatsinks, fans, power meters? (~$200)
2. **Test user availability**: Can we recruit 3-5 non-technical users this week?
3. **Quiet test environment**: Do we have access to quiet room (40dB) for voice testing?
4. **Test PDFs for RAG**: Do we have sample documents (10-page, 50-page) ready?
5. **Fallback plan**: If Pi 5 shows poor performance, do we test RK3588 immediately or stop?
6. **Time allocation**: Is 2-3 weeks realistic, or need to compress to 1 week?
7. **Success criteria ownership**: Who makes final go/no-go call? Product? Engineering? Both?
8. **Documentation review**: Should results be presented as slide deck or written report?
9. **Next steps planning**: If GO, do we start full implementation immediately or wait for other milestones?
10. **Failure recovery**: If NO-GO, is project paused, pivoted, or terminated?

---

*Plan generated: April 6, 2026*
*Estimated Duration: 2-3 weeks*
*Budget Required: ~$200-500 (hardware)*
*Status: Ready for execution pending confirmation of items above*