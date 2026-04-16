# Technical Research Report

## 1. Technical Solutions

### 1.1 Core Tech Stack Recommendations

#### Hardware Platform Options


| Platform                        | Processor                      | RAM                | AI Acceleration            | Power                 | Size                | Cost                   | Maturity |
| ------------------------------- | ------------------------------ | ------------------ | -------------------------- | --------------------- | ------------------- | ---------------------- | -------- |
| **Raspberry Pi 5 / CM5**        | BCM2712 (2.4GHz quad-core ARM) | Up to 16GB LPDDR4X | VideoCore VII GPU, H.265   | 5-8W active, ~1W idle | Credit card         | ~$60-150 (module only) | ⭐⭐⭐⭐⭐    |
| **Qualcomm Snapdragon 8 Gen 3** | 8-core Kryo (ARM)              | 8-16GB LPDDR5X     | Hexagon NPU (45 TOPS)      | 3-10W                 | Phone-sized         | ~$150-300 (dev kit)    | ⭐⭐⭐⭐     |
| **Intel N100/N200**             | 4-core x86 (Alder Lake-N)      | Up to 16GB DDR5    | Intel UHD (no NPU)         | 6-15W                 | Small SBC           | ~$80-150               | ⭐⭐⭐⭐⭐    |
| **RK3588 (Rockchip)**           | 8-core ARM (4×A76+4×A55)       | Up to 32GB LPDDR5  | 6 TOPS NPU                 | 5-10W                 | SBC                 | ~$100-200              | ⭐⭐⭐⭐     |
| **Apple Silicon (M1/M2)**       | Apple M-series                 | 8-16GB unified     | Neural Engine (11-15 TOPS) | 10-20W                | Mac Mini / portable | ~$500-700              | ⭐⭐⭐⭐     |


**Recommendation**: **Raspberry Pi CM5** for initial development, with **Qualcomm Snapdragon** as premium tier for NPU acceleration.

**Rationale**:

- CM5: Proven ecosystem, low power, good software support, modular for custom boards
- Snapdragon: Superior AI performance per watt, integrated NPU for voice/image tasks

---

#### AI Model Runtime & Framework


| Framework           | Platforms      | Quantization      | Multimodal     | Pros                           | Cons                          |
| ------------------- | -------------- | ----------------- | -------------- | ------------------------------ | ----------------------------- |
| **llama.cpp**       | All (ARM, x86) | GGUF (Q4, Q5, Q8) | Via CLIP/LLaVA | Mature, fast, universal        | CPU-only on most platforms    |
| **ONNX Runtime**    | All            | INT8, INT4        | Yes            | Hardware acceleration support  | Complex model conversion      |
| **vLLM**            | x86/ARM64      | FP16, INT8        | Limited        | PagedAttention for throughput  | Memory hungry, server-focused |
| **TensorFlow Lite** | Mobile/ARM     | INT8, FP16        | Yes            | Good mobile optimization       | Limited model support         |
| **llamafile**       | All            | GGUF              | Limited        | Single-file deployment         | Less flexible                 |
| **MLC LLM**         | All            | Various           | Yes            | Auto-optimization for hardware | Newer, less mature            |


**Recommendation**: **llama.cpp** as primary runtime, **ONNX Runtime** for NPU-accelerated models on Snapdragon.

---

#### Model Selection (1B-7B Range)


| Model                     | Size            | Multimodal    | Code  | Voice     | Hardware | License    |
| ------------------------- | --------------- | ------------- | ----- | --------- | -------- | ---------- |
| **Llama 3.1 8B (Q4)**     | ~4.5GB          | Via LLaVA     | ⭐⭐⭐⭐⭐ | Via Piper | Any      | Llama 3.1  |
| **Llama 3.2 3B (Q4)**     | ~1.8GB          | Vision-native | ⭐⭐⭐⭐  | Via Piper | Any      | Llama 3.1  |
| **Llama 3.2 1B (Q4)**     | ~0.7GB          | Vision-native | ⭐⭐⭐   | Via Piper | Any      | Llama 3.1  |
| **Mistral 7B (Q4)**       | ~4.1GB          | Via LLaVA     | ⭐⭐⭐⭐  | Via Piper | Any      | Apache 2.0 |
| **Phi-3 Mini 3.8B (Q4)**  | ~2.3GB          | Via LLaVA     | ⭐⭐⭐⭐  | Via Piper | Any      | MIT        |
| **Phi-4 14B (Q4)**        | ~8GB            | No            | ⭐⭐⭐⭐⭐ | Via Piper | 8GB+ RAM | MIT        |
| **Qwen2.5 7B (Q4)**       | ~4.5GB          | Yes           | ⭐⭐⭐⭐  | Via Piper | Any      | Apache 2.0 |
| **Gemma 2 2B (Q4)**       | ~1.5GB          | No            | ⭐⭐⭐   | Via Piper | Any      | Gemma      |
| **DeepSeek-R1 1.5B (Q4)** | ~1GB            | No            | ⭐⭐⭐⭐  | Via Piper | Any      | MIT        |
| **Whisper Base/Medium**   | ~150MB / ~1.5GB | N/A           | N/A   | STT       | Any      | MIT        |
| **Piper TTS**             | ~50-200MB       | N/A           | N/A   | TTS       | Any      | MIT        |


**Recommended Model Stack**:

- **Primary**: Llama 3.2 3B (Q4) - Good balance of capability and size
- **Vision**: Llama 3.2 3B (vision-native, same model)
- **Code-heavy tasks**: DeepSeek-R1 1.5B or Phi-3 Mini
- **High-quality mode**: Mistral 7B or Llama 3.1 8B
- **Speech**: Whisper Base (~150MB, real-time on ARM)
- **TTS**: Piper (multilingual, small, fast)

---

#### API & Communication Layer


| API Style             | Pros                                              | Cons                               | Recommendation        |
| --------------------- | ------------------------------------------------- | ---------------------------------- | --------------------- |
| **OpenAI-compatible** | Familiar to developers, wide tool support         | May not expose all local features  | ✅ **Primary**         |
| **Custom REST**       | Full control over features                        | Requires custom client libraries   | Secondary             |
| **WebSocket**         | Real-time streaming, low latency                  | More complex for simple use cases  | For streaming chat    |
| **gRPC**              | High performance, typed                           | Requires protobuf, heavier clients | Optional for advanced |
| **MCP Protocol**      | Native skill integration, Cursor/Codex compatible | Emerging standard                  | ✅ **For skills**      |


**Recommendation**: 

- OpenAI-compatible `/v1/chat/completions` endpoint for compatibility
- MCP (Model Context Protocol) for skill/tool integration
- WebSocket for real-time streaming responses

---

#### Companion App Approach


| Approach                  | Pros                                      | Cons                       | Recommendation    |
| ------------------------- | ----------------------------------------- | -------------------------- | ----------------- |
| **PWA (Web)**             | Universal, no app stores, instant updates | Limited native features    | ✅ **Primary**     |
| **React Native**          | Near-native, cross-platform               | App store overhead, larger | Secondary         |
| **Flutter**               | Fast, beautiful, cross-platform           | Dart learning curve        | Alternative       |
| **Native (Swift/Kotlin)** | Best performance, full features           | Duplicate development      | Premium tier only |


**Recommendation**: **PWA** as primary interface - responsive web app that works on mobile/desktop, served directly from the device via local WiFi hotspot. This enables the "interaction-headless" design where the user's own device (with superior screen, input methods, and familiarity) serves as the display and control surface.

---

#### Operating System & Base


| OS                           | Pros                              | Cons                        | Recommendation              |
| ---------------------------- | --------------------------------- | --------------------------- | --------------------------- |
| **Raspberry Pi OS / Debian** | Mature, huge ecosystem, apt       | Larger footprint            | ✅ **For CM5**               |
| **Alpine Linux**             | Tiny, secure, fast boot           | Limited packages, musl libc | For minimal builds          |
| **Buildroot/Yocto**          | Fully custom, smallest            | Complex to maintain         | For production optimization |
| **Ubuntu Core**              | Snap packages, commercial support | Snap complexity             | Enterprise option           |


**Recommendation**: **Raspberry Pi OS Lite** for development, **Alpine Linux** or **Buildroot** for optimized production builds.

---

### 1.2 Rationale for Technology Choices

1. **Raspberry Pi CM5 + Pi OS**:
  - Proven, stable platform with excellent documentation
  - Compute Module form factor allows custom carrier board design
  - 16GB RAM option available for larger models
  - Power management well-understood
  - $1000 cost target achievable with custom carrier + battery + enclosure
2. **Llama 3.2 3B (Q4) + llama.cpp**:
  - 1.8GB fits comfortably on 4GB system
  - Native multimodal (vision) eliminates need for separate vision model
  - Llama 3.1 license allows commercial use
  - 20-40 tokens/second achievable on Pi 5 / CM5
  - Quantized Q4 maintains ~95% of FP16 quality
3. **OpenAI-compatible API**:
  - Developers can use existing OpenAI SDKs/tools (just change base_url)
  - LangChain, LlamaIndex, Cursor, etc. work immediately
  - Reduces documentation/support burden
  - Skills can use standard function calling format
4. **PWA companion app + "Interaction-Headless" Design**:
  - No app store approval process
  - Update mechanism built-in (device serves latest version)
  - Works on any device with browser (iOS, Android, desktop)
  - Can still "install" to home screen like native app
  - Zero-friction for "zero-setup" requirement
  - **Critical**: Device has no built-in display for chat - user's phone/tablet/computer is always the superior display
  - Physical LEDs + button provide status/wake control without adding UI complexity
5. **MCP for skills**:
  - Cursor/Codex ecosystem compatibility
  - Markdown-based skills are human-readable and versionable
  - Growing ecosystem of MCP servers (files, databases, APIs)
  - Allows third-party skill development

---

### 1.3 Alternatives Considered

#### Hardware Alternatives

- **Apple Silicon M4**: Best performance/watt, but closed ecosystem, higher cost (~$600+), difficult to integrate into custom hardware
- **NVIDIA Jetson Nano/Orin**: Excellent CUDA/TensorRT support, but power hungry (15-40W), costly, overspec'd for 7B models
- **Rockchip RK3588S**: Good NPU for the price, but software ecosystem less mature than Raspberry Pi

#### Model Alternatives

- **GPT-4/Claude via API fallback**: Rejected because core requirement is no internet dependency
- **TinyLlama 1.1B**: Too limited capability, save only for extreme battery conservation mode
- **Mamba/State Space Models**: Promising but ecosystem too immature for 2024/2025 product

#### Software Alternatives

- **Ollama**: Good for development, but too heavy for embedded (requires Docker or large binaries)
- **Docker/Podman containers**: Adds overhead, complicate zero-setup promise
- **Home Assistant OS**: Good integration but too home-automation focused

---

## 2. Data Scale Estimation

### 2.1 Data Volume Estimation

#### Model Storage Requirements - Basic Tier (Chat/Voice/Vision Only)


| Component                       | Size        | Notes                                 |
| ------------------------------- | ----------- | ------------------------------------- |
| Base OS (Alpine/Debian)         | 500MB - 2GB | Minimal install + dependencies        |
| llama.cpp + runtime             | 100-300MB   | Binary + libraries                    |
| Primary model (Llama 3.2 3B Q4) | 1.8GB       | Single multimodal model               |
| Whisper STT model               | 150MB       | base.en for English                   |
| Piper TTS voices (2-3)          | 50-200MB    | Multilingual pack                     |
| **Model Subtotal**              | **2.5-4GB** | Core AI capabilities                  |
| Skill definitions               | 10-100MB    | Markdown files, templates             |
| User data (conversations)       | 100MB - 2GB | History, preferences, learned context |
| **Total for Basic Tier**        | **4-8GB**   | Single model, chat/voice/vision       |
| **Recommended (Basic)**         | **16-32GB** | Comfortable with model + growth       |


#### Model Storage Requirements - Premium/Enterprise Tier (With RAG)


| Component                       | Size         | Notes                               |
| ------------------------------- | ------------ | ----------------------------------- |
| Base OS + AI Runtime            | 2-3GB        | Minimal install + dependencies      |
| Primary model (Llama 3.2 3B Q4) | 1.8GB        | Single multimodal model             |
| Secondary model (code/RAG)      | 1-4GB        | Phi-3 Mini, Mistral 7B, or similar  |
| Whisper + Piper TTS             | 200-400MB    | Speech recognition & synthesis      |
| **Model Subtotal**              | **4-8GB**    | Multiple models for different tasks |
| RAG Vector Database (ChromaDB)  | 1-5GB        | Document embeddings & index         |
| Document storage                | 10-100GB     | User-uploaded PDFs, images, etc.    |
| Skill definitions               | 10-100MB     | Markdown files, templates           |
| User data (conversations)       | 100MB - 2GB  | History, preferences, context       |
| **Total for Premium Tier**      | **32-128GB** | Full RAG capability                 |
| **Recommended (Premium)**       | **64-128GB** | Multiple models + document corpus   |


#### Runtime Memory Requirements - Basic Tier


| Operation                      | RAM Usage  | Notes                           |
| ------------------------------ | ---------- | ------------------------------- |
| OS + services                  | 500MB-1GB  | Base system, API server         |
| Model loaded (Llama 3.2 3B Q4) | 3-4GB      | Memory-mapped model weights     |
| Active inference               | +500MB-1GB | KV cache, context, activations  |
| Whisper (concurrent)           | +200MB     | Speech recognition              |
| Piper TTS (concurrent)         | +100MB     | Speech synthesis                |
| **Total for Basic Tier**       | **4-6GB**  | Single model, chat/voice/vision |
| **Recommended (Basic)**        | **8GB**    | Comfortable operation           |


#### Runtime Memory Requirements - Premium/Enterprise Tier


| Operation                      | RAM Usage  | Notes                          |
| ------------------------------ | ---------- | ------------------------------ |
| OS + services                  | 500MB-1GB  | Base system, API server        |
| Model loaded (Llama 3.2 3B Q4) | 3-4GB      | Primary model weights          |
| Secondary model (optional)     | +2-4GB     | Code/RAG specialized model     |
| Active inference               | +500MB-2GB | KV cache, context, activations |
| Whisper + Piper                | +300MB     | Speech pipeline                |
| Vector DB (ChromaDB)           | +500MB-2GB | Document embeddings resident   |
| **Total for Premium Tier**     | **8-12GB** | Multiple models + RAG          |
| **Recommended (Premium)**      | **16GB**   | Full capability with headroom  |


### 2.2 Storage Space Estimation - By Tier

#### Basic Tier Storage Options (Chat/Voice/Vision - No RAG)


| Storage Tier           | Size    | Use Case                                          |
| ---------------------- | ------- | ------------------------------------------------- |
| **16GB eMMC**          | 16GB    | ✅ **Basic minimum**, single model, conversations  |
| **32GB eMMC**          | 32GB    | ✅ **Basic recommended**, model + skills + history |
| **64GB eMMC**          | 64GB    | Comfortable with growth space                     |
| **SD Card (fallback)** | 32-64GB | Consumer upgradeable, slower but functional       |


**Recommendation**: 32GB eMMC for Basic tier (sufficient for single model + conversation history, no document storage needed).

#### Premium/Enterprise Tier Storage Options (With RAG)


| Storage Tier       | Size     | Use Case                                        |
| ------------------ | -------- | ----------------------------------------------- |
| **64GB eMMC**      | 64GB     | Minimum for RAG, limited document corpus        |
| **128GB NVMe**     | 128GB    | ✅ **Premium recommended**, full RAG + documents |
| **256GB NVMe**     | 256GB    | Enterprise, large document libraries            |
| **SD Card + NVMe** | Variable | Hybrid: OS on eMMC, documents on external SD    |


**Recommendation**: 128GB NVMe M.2 for Premium tier with full RAG capability (CM5 supports NVMe via PCIe).

### 2.3 Expected Performance Bottlenecks


| Bottleneck                 | Impact                      | Mitigation                                                                     |
| -------------------------- | --------------------------- | ------------------------------------------------------------------------------ |
| **Inference speed (CPU)**  | 10-40 tokens/sec on Pi CM5  | Acceptable for chat; use streaming UI; offer "thinking mode" for complex tasks |
| **First token latency**    | 0.5-2 seconds               | Pre-warm model on boot; show typing indicator immediately                      |
| **Multimodal (image)**     | 5-15 seconds for 1 image    | Show progress; cache vision embeddings; downsample large images                |
| **Voice STT**              | Real-time on Pi 4+          | Use Whisper Base (not Medium); on-device only                                  |
| **Concurrent users**       | Not designed for multi-user | Enforce single-user; queue requests gracefully                                 |
| **Battery life (active)**  | ~2-4 hours continuous       | Aggressive power management; sleep when idle; "close cover" hibernation        |
| **Battery life (standby)** | Days to weeks               | Suspend to RAM or disk; wake on Bluetooth/WiFi activity                        |


---

## 3. Feasibility Analysis

### 3.1 Technical Feasibility

#### ✅ Highly Feasible

1. **Basic chat with Llama 3.2 3B**: Proven on Raspberry Pi 5 at 25-35 tokens/second
2. **Offline voice with Whisper Base**: Real-time transcription achievable (~0.3 RTF on Pi 5)
3. **TTS with Piper**: Fast, high quality, multiple languages
4. **PWA companion app**: Standard web technologies, works universally
5. **OpenAI-compatible API**: Simple FastAPI/Flask implementation
6. **MCP skill system**: Reference implementation available from Cursor/Codex
7. **Sleep/hibernate**: Standard Linux power management

#### ⚠️ Moderate Risk (Requires Validation)

1. **Vision understanding**: Llama 3.2 vision needs validation on ARM - CLIP-style vision encoder may be slower than text-only
2. **Code generation quality**: Smaller models (3B) competent but not expert-level - need to validate against user expectations
3. **Battery life targets**: Active AI inference is power-hungry; 2-4 hours may not meet user expectations for "portable"
4. **Heat management**: Sustained inference generates heat; fanless design may throttle performance
5. **Zero-setup Bluetooth**: BLE pairing UX varies by device; "just works" promise needs careful implementation

#### ❌ Challenging / Requires Trade-offs

1. **Running multiple large models simultaneously**: Not feasible on 8GB RAM - need model swapping strategy
2. **Llama 3.1 70B or larger**: Completely infeasible on-device - must use "bigger AI via network" fallback
3. **Training/fine-tuning on device**: Not feasible - limited to inference only
4. **Full multimodal (video, audio understanding)**: Beyond current on-device capabilities

### 3.2 Potential Risks


| Risk                           | Probability | Impact | Description                                                            |
| ------------------------------ | ----------- | ------ | ---------------------------------------------------------------------- |
| **Model quality perception**   | Medium      | High   | Users expect GPT-4 quality; 3B model may disappoint for complex tasks  |
| **Battery life insufficient**  | Medium      | High   | 2-4 hours active use may feel limiting; needs excellent standby time   |
| **Thermal throttling**         | Medium      | Medium | Passive cooling may limit sustained performance                        |
| **Hardware supply chain**      | Low         | High   | Raspberry Pi shortages historically problematic                        |
| **Skill marketplace adoption** | Medium      | Medium | Chicken-and-egg: needs users for developers, needs skills for users    |
| **Regulatory compliance**      | Medium      | Medium | HIPAA, legal privilege requirements need validation                    |
| **Competition from phones**    | High        | Medium | Modern smartphones can run small models; differentiation must be clear |
| **Cost overruns**              | Medium      | Medium | $1000 target tight with custom PCB, battery, enclosure, display        |


### 3.3 Mitigation Measures


| Risk              | Mitigation                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Model quality** | Set clear expectations; offer "thinking mode" and "bigger AI via network" options; curate best prompts/skills       |
| **Battery life**  | Aggressive power management; fast wake from sleep; positioning as "extended use with charging breaks" not "all-day" |
| **Thermal**       | Include thermal design in enclosure; allow optional fan; throttle gracefully with clear UI indication               |
| **Supply chain**  | Dual-source components; maintain compatibility with alternative boards (RK3588 as backup)                           |
| **Marketplace**   | Seed with 20-30 high-quality first-party skills; partner with Cursor community                                      |
| **Regulatory**    | Engage consultants early; offer air-gapped version for compliance scenarios                                         |
| **Competition**   | Emphasize privacy, zero-setup, API access, 24/7 agent - features phones don't offer natively                        |
| **Cost**          | Phase 1: DIY kit (~~$300); Phase 2: Assembled (~~$600); Phase 3: Polished product (~$1000)                          |


---

## 4. Recommended Solution

### 4.1 Recommended Tech Stack

#### Hardware (Base Tier)

- **Board**: Raspberry Pi CM5 (16GB RAM variant)
- **Storage**: 64GB eMMC on module + microSD slot for expansion
- **Connectivity**: WiFi 6, Bluetooth 5.2, Gigabit Ethernet, USB-C (power + data)
- **Audio**: MEMS microphone array (3 mics) + speaker amplifier
- **Physical Interface**: 
  - Multi-function button (power on/off, wake, sleep, reset)
  - 3-LED status array (power, connectivity, activity/status)
  - **No touchscreen** - all interaction via user's device (PWA/API)
  - Optional: Small e-ink display (2-3") for IP address/QR code (diagnostics only)
- **Battery**: 5000-10000mAh Li-Po (2-4 hours active, weeks standby)
- **Enclosure**: Custom PCB carrier + 3D printed/metal enclosure, tablet-sized

#### Hardware (Premium Tier)

- **Board**: Qualcomm Snapdragon 8 Gen 3 development kit or custom board
- **NPU**: Hexagon 45 TOPS NPU for vision and voice acceleration
- **Storage**: 128GB UFS or NVMe SSD
- **RAM**: 16GB LPDDR5X
- **Physical Interface**: 
  - Multi-function button (power on/off, wake, sleep, reset)
  - 3-LED status array (power, connectivity, activity/status)
  - **No touchscreen** - all interaction via user's device (PWA/API)
  - Optional: Small e-ink display (2-3") or diagnostic USB-C serial console
- **Cost target**: $1500-2000

#### Software Stack - Basic Tier

- **OS**: Alpine Linux (production) / Raspberry Pi OS Lite (development)
- **Runtime**: llama.cpp (primary) + ONNX Runtime (for NPU models)
- **API Server**: FastAPI (Python) for OpenAI-compatible endpoints
- **Voice**: whisper.cpp (STT) + Piper (TTS)
- **Skills**: MCP (Model Context Protocol) - basic skills only, no file system tools
- **Companion**: PWA (React/Vue) served by device
- **Database**: SQLite only (conversations, preferences, config)
- **RAG**: ❌ **Not included** - no vector database, no document processing

#### Software Stack - Premium/Enterprise Tier

- **OS**: Alpine Linux (production) / Raspberry Pi OS Lite (development)
- **Runtime**: llama.cpp (primary) + ONNX Runtime (for NPU models)
- **API Server**: FastAPI (Python) or Actix (Rust) for OpenAI-compatible endpoints
- **Voice**: whisper.cpp (STT) + Piper (TTS)
- **Skills**: MCP (Model Context Protocol) with full tool support
- **Companion**: PWA (React/Vue) served by device
- **Database**: SQLite (user data) + ChromaDB or similar for RAG vector store
- **Document Processing**: OCR pipeline (Tesseract), chunking, embedding generation
- **RAG**: ✅ **Fully enabled** - document upload, semantic search, citations

#### Model Configuration

- **Default**: Llama 3.2 3B (Q4) - multimodal, fast, capable
- **Code mode**: Phi-3 Mini 3.8B or DeepSeek-R1 1.5B
- **Quality mode**: Llama 3.1 8B (when power connected / user requests)
- **Vision**: Llama 3.2 3B (native vision capability)
- **Voice**: Whisper Base.en (STT) + Piper voices (TTS)

### 4.2 Recommendation Rationale

1. **Raspberry Pi CM5 base**: Lowest risk, best ecosystem, modular for custom hardware, hits cost target
2. **Llama 3.2 3B**: Best on-device multimodal model available; runs at acceptable speed on CM5
3. **Alpine Linux**: Minimal attack surface, fast boot, small storage footprint
4. **OpenAI API compatibility**: Maximizes developer adoption, immediate tool ecosystem
5. **MCP skills**: Positions product within emerging AI agent ecosystem
6. **PWA approach**: Eliminates app store friction, works on all devices instantly

---

## 5. Items to Confirm

### Hardware Decisions Needed

1. **Thermal solution**: Fanless with heatsink, or active fan? Impact on enclosure design
2. **Physical feedback**: LED pattern complexity (simple 3-LED vs. RGB ring)? Optional e-ink for diagnostics?
3. **Battery**: Hot-swappable? USB-C charging only, or wireless charging?
4. **Audio**: Array mics for far-field, or simple mic sufficient?
5. **Enclosure material**: Plastic (cost), aluminum (heat, premium feel), or hybrid?
6. **Note**: All tiers remain "interaction-headless" - no built-in touchscreen for chat. User's device is always the display via PWA/API.

### Software Decisions Needed

1. **Model hot-swapping**: Should users be able to switch models without restart? (Requires RAM management)
2. **RAG storage**: Full documents on-device, or just embeddings? Max document size?
3. **User authentication**: PIN? Biometric? Or physical-only security (device possession = access)?
4. **Update mechanism**: OTA via internet (when available), or manual SD card flash only?
5. **Backup/restore**: How does user move data to new device? Encrypted export?

### Business Decisions Needed

1. **Open source strategy**: Full open source (hardware designs, software)? Or proprietary?
2. **Skill marketplace fees**: Free? Revenue share? Subscription?
3. **Custom model hosting**: Will you provide hosting for user fine-tuned models?
4. **Warranty and support**: Duration? DIY tier vs. commercial tier?
5. **Regulatory pre-certification**: Pursue HIPAA, legal privilege certifications upfront, or on-demand?

---

## 6. User Flows & Use Cases

### 6.1 Casual Users (PWA-Based Experience)

**Profile**: Privacy-conscious consumers, students, tourists, general users seeking simple AI access without technical setup.

#### First-Time Setup Flow

```
Step 1: Unbox & Power On
├─ User presses power button on AI device
├─ LED indicator shows startup sequence (blue → green)
└─ Device creates WiFi hotspot "PrivateAI-XXXX" + Bluetooth beacon

Step 2: Connect Device
├─ User opens phone WiFi settings
├─ Selects "PrivateAI-XXXX" network
└─ Auto-redirects to captive portal OR scans QR code on device

Step 3: PWA Loads (Zero Install)
├─ Browser loads PWA from device (http://192.168.1.1) in ~2 seconds
├─ Full chat interface appears immediately
├─ Optional: "Add to Home Screen" prompt for app-like icon
└─ AI ready to chat - no account, no configuration

Step 4: First Interaction
├─ User types or speaks first message
├─ AI responds with streaming text
├─ Voice output if enabled
└─ Conversation history stored locally on device
```

#### Ongoing Use Flow

```
Daily Usage Pattern:
├─ User presses button on device (or taps home screen icon)
├─ Phone auto-connects to known "PrivateAI-XXXX" WiFi
├─ PWA opens instantly (cached, no reload needed)
├─ Chat resumes with full history
├─ Voice commands: "What's on my calendar today?"
└─ Close cover → device sleeps; open → instant resume
```

**Typical Activities**:

- General Q&A and conversation
- Document summarization (upload PDF via PWA)
- Voice diary/journaling
- Travel translation and recommendations
- Study help and tutoring
- Writing assistance (emails, messages)

---

### 6.2 Power Users (Advanced PWA + API Access)

**Profile**: Developers, knowledge workers, researchers, creators who need deeper integration and workflow automation.

#### First-Time Setup Flow

```
Step 1: Device Setup (Same as Casual)
├─ Power on, connect to WiFi hotspot
└─ PWA loads

Step 2: Enable Advanced Features
├─ Navigate to Settings → "Developer Mode"
├─ Generate API key (local, never transmitted externally)
├─ Download local configuration file (or display QR code)
└─ Optional: Install companion CLI tool (curl script from device)

Step 3: Configure Skills
├─ Browse Skill Marketplace in PWA
├─ Install pre-built skills: "Calendar Sync", "Email Assistant", "Code Reviewer"
├─ Or upload custom Skill.md files
└─ Configure skill permissions (filesystem access, external APIs)

Step 4: Integration Setup
├─ Configure 24/7 Agent settings
│   ├─ Enable "Monitor Downloads folder for new PDFs"
│   ├─ Enable "Daily morning briefing at 8 AM"
│   └─ Enable "Smart home integration" (MQTT/Hubitat)
└─ Set up model preferences per task type
```

#### Ongoing Use Flow

```
Daily Usage Patterns:

Pattern A: Morning Briefing (Autonomous Agent)
├─ 8:00 AM: Agent wakes from sleep
├─ Processes overnight emails (via IMAP skill)
├─ Reads calendar events (via CalDAV skill)
├─ Reviews news feeds (via RSS skill, cached)
├─ Generates summary report
└─ 8:15 AM: Speaks briefing when user opens cover

Pattern B: Code Development
├─ User opens IDE (VS Code with extension)
├─ Extension connects to AI device API (localhost:8080)
├─ AI provides inline suggestions, code review
├─ User invokes: "Explain this function"
├─ AI analyzes code context via MCP tool
└─ Response streams into IDE sidebar

Pattern C: Document Analysis Pipeline
├─ User drops 50 PDFs into "Watch" folder via SMB share
├─ 24/7 Agent detects new files, processes via OCR + RAG
├─ Indexes into local vector database
├─ User queries: "What do these contracts say about liability?"
├─ AI searches indexed docs, provides synthesized answer
└─ All processing local, zero cloud dependency

Pattern D: Cross-Device Sync (Optional Cloud)
├─ User has 2 AI devices (home + office)
├─ When internet available, encrypted sync of conversations
├─ Zero-knowledge architecture: you hold keys, not vendor
└─ Seamless conversation continuity across locations
```

**Advanced Features Utilized**:

- **MCP Tools**: File system access, database queries, API integrations
- **Custom Skills**: User-created or marketplace skills for specific workflows
- **Multi-modal batch processing**: Process entire folders of images/documents
- **Workflow automation**: IFTTT-style triggers with local execution
- **IDE integrations**: Cursor, VS Code, JetBrains via local API
- **Voice agents**: Continuous listening mode with wake word

---

### 6.3 Developers (Full API + Custom Integrations)

**Profile**: Software engineers, system integrators, enterprise developers building on top of the AI infrastructure.

#### First-Time Setup Flow

```
Step 1: Infrastructure Deployment
├─ Power on device
├─ Connect via SSH (root access available)
├─ Full Linux environment with package manager
└─ Docker available for custom service deployment

Step 2: API Integration
├─ OpenAI-compatible endpoint: http://ai-device.local:8080/v1/chat/completions
├─ WebSocket streaming: ws://ai-device.local:8080/v1/stream
├─ MCP Server: mcp://ai-device.local:8080/mcp
└─ Swagger/OpenAPI documentation served from device

Step 3: Custom Model Deployment
├─ Upload GGUF model via web interface or SCP
├─ Configure model slot (up to 4 models on 16GB variant)
├─ Hot-swap between models via API call
├─ Deploy fine-tuned LoRA adapters
└─ Optional: Connect to external model hub when online

Step 4: Build Custom Skills
├─ Create Skill.md with MCP tool definitions
├─ Build custom MCP servers (Python/Node/Go)
├─ Test locally: device serves as dev environment
├─ Package for marketplace submission
└─ Version control with git on device storage
```

#### Development Workflows

```
Workflow A: Mobile App Development
├─ Developer builds iOS/Android app
├─ App discovers AI device via mDNS/Bonjour
├─ REST API calls for chat, vision, voice
├─ Edge deployment: AI processing on-device, not cloud
├─ Zero backend infrastructure needed
└─ Privacy-first: user data never leaves their hardware

Workflow B: Enterprise Integration
├─ Deploy AI device to air-gapped environment
├─ Integrate with internal systems via VPN/API gateway
├─ Custom skills for internal databases (SQL, ERP)
├─ Audit logging to local SIEM
├─ HIPAA/legal privilege compliance: zero external data flow
└─ Scale: Multiple devices federated via local network

Workflow C: IoT & Edge Computing
├─ AI device connects to sensors (MQTT, Modbus, GPIO)
├─ 24/7 agent monitors sensor data
├─ Local inference for anomaly detection
├─ Trigger actions: "If temperature > threshold, alert safety team"
├─ Works completely offline (factory floor, remote site)
└─ Optional: Batch sync when connectivity restored

Workflow D: Research & Experimentation
├─ Run multiple models simultaneously (if RAM permits)
├─ A/B test prompts and skills with local benchmark dataset
├─ Fine-tune models on local data (limited, experimental)
├─ Profile performance: tokens/sec, power consumption, thermals
├─ Build custom quantization pipelines
└─ Publish findings/reproducible research (fully offline capable)
```

**Developer Features**:

- **Full API access**: OpenAI-compatible, WebSocket, gRPC, MCP
- **Multi-language SDKs**: Python, JavaScript, Go, Rust (community)
- **Local development environment**: Build and test on the device itself
- **Custom model hosting**: Deploy proprietary/fine-tuned models
- **Debugging tools**: Request/response logs, performance metrics, thermal monitoring
- **CI/CD integration**: Deploy skills via Git webhooks
- **Clustering**: Federate multiple devices for distributed workloads

---

## 7. User Segment Comparison

### 7.1 Function Comparison (Side-by-Side)


| Capability                | Casual Users                  | Power Users                 | Developers                    |
| ------------------------- | ----------------------------- | --------------------------- | ----------------------------- |
| **Interface**             | PWA (browser)                 | PWA + Optional native app   | API + SSH + Custom apps       |
| **Setup Complexity**      | Zero (2 minutes)              | Low (5-10 minutes)          | Medium (30+ minutes)          |
| **AI Models**             | Single default (Llama 3.2 3B) | Multiple, user-switchable   | Unlimited + custom uploads    |
| **Skills/MCP**            | Pre-installed only            | Marketplace + basic custom  | Full marketplace + custom dev |
| **24/7 Agent**            | Basic (time triggers)         | Advanced (file watch, APIs) | Fully programmable            |
| **Voice Features**        | Push-to-talk                  | Wake word + continuous      | Custom wake words, pipelines  |
| **Vision**                | Camera snap → describe        | Batch processing, OCR       | Custom vision pipelines       |
| **RAG/Documents**         | Upload via PWA                | SMB/NFS watch folders       | Custom vector DB, embeddings  |
| **API Access**            | ❌ No                          | ✅ Yes (read-only)           | ✅ Full (read/write/admin)     |
| **External Integrations** | ❌ No                          | ✅ Via skills (optional)     | ✅ Direct API/MCP/tooling      |
| **SSH/Terminal**          | ❌ No                          | ❌ No                        | ✅ Full Linux access           |
| **Custom Code**           | ❌ No                          | ✅ Skill configs only        | ✅ Any language, Docker        |
| **Multi-device Sync**     | ❌ No                          | ✅ Optional cloud sync       | ✅ Custom sync protocols       |
| **Enterprise Features**   | ❌ No                          | ✅ HIPAA-ready config        | ✅ Full compliance tools       |


### 7.2 Scope of Applications


| Use Case Domain             | Casual Users | Power Users | Developers |
| --------------------------- | ------------ | ----------- | ---------- |
| **Personal Productivity**   | ⭐⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐       |
| **Learning & Education**    | ⭐⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐       |
| **Travel & Translation**    | ⭐⭐⭐⭐⭐        | ⭐⭐⭐⭐        | ⭐⭐⭐        |
| **Creative Writing**        | ⭐⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐       |
| **General Q&A**             | ⭐⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐⭐      |
| **Document Analysis**       | ⭐⭐⭐⭐         | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐⭐      |
| **Code Assistance**         | ⭐⭐⭐          | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐⭐      |
| **Workflow Automation**     | ❌            | ⭐⭐⭐⭐⭐       | ⭐⭐⭐⭐⭐      |
| **System Integration**      | ❌            | ⭐⭐⭐         | ⭐⭐⭐⭐⭐      |
| **Custom App Development**  | ❌            | ❌           | ⭐⭐⭐⭐⭐      |
| **IoT/Edge Computing**      | ❌            | ⭐⭐⭐         | ⭐⭐⭐⭐⭐      |
| **Enterprise Deployment**   | ❌            | ⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐      |
| **Research/ML Ops**         | ❌            | ⭐⭐          | ⭐⭐⭐⭐⭐      |
| **Multi-user/Multi-device** | ⭐⭐           | ⭐⭐⭐⭐        | ⭐⭐⭐⭐⭐      |


### 7.3 Cost Comparison - Recommended Configuration (Raspberry Pi CM5)


| Cost Component              | Casual Users    | Power Users                 | Developers                |
| --------------------------- | --------------- | --------------------------- | ------------------------- |
| **Hardware (One-time)**     |                 |                             |                           |
| Base device (CM5 8GB/64GB)  | ~$300 (DIY kit) | ~$300 (DIY kit)             | ~$300 (DIY kit)           |
| Assembled + enclosure       | ~$600           | ~$600                       | ~$600                     |
| Premium assembled           | ~$1000          | ~$1000                      | ~$1000                    |
| **Software (Ongoing)**      |                 |                             |                           |
| Base software               | Included        | Included                    | Included                  |
| Skill marketplace           | Free tier       | Premium skills $5-20/mo     | Custom dev free + premium |
| Model updates               | Free            | Free + optional paid models | Custom models self-hosted |
| Cloud sync (optional)       | N/A             | $5-10/mo                    | Self-hosted or N/A        |
| **Setup Costs**             |                 |                             |                           |
| Time to productive          | 2 minutes       | 10 minutes                  | 1-4 hours                 |
| Learning curve              | None            | Low                         | Medium-High               |
| External services           | None            | Optional (calendars, etc.)  | Custom infrastructure     |
| **Running Costs**           |                 |                             |                           |
| Electricity (~5W)           | ~$3/year        | ~$3/year                    | ~$3/year                  |
| Battery replacement         | ~$20/3 years    | ~$20/3 years                | ~$20/3 years              |
| Internet (for sync/updates) | Not required    | Optional                    | Optional                  |
| **Total 3-Year TCO**        |                 |                             |                           |
| DIY path                    | ~$310           | ~$310-400                   | ~$310-400                 |
| Assembled path              | ~$610           | ~$610-700                   | ~$610-700                 |
| Premium + max services      | ~$1000          | ~$1100-1200                 | ~$1100-1200               |


### 7.4 Cost Comparison - Premium Configuration (Snapdragon 8 Gen 3)


| Cost Component                             | Casual Users    | Power Users             | Developers               |
| ------------------------------------------ | --------------- | ----------------------- | ------------------------ |
| **Hardware (One-time)**                    |                 |                         |                          |
| Base device (16GB/128GB + NPU)             | ~$800 (dev kit) | ~$800 (dev kit)         | ~$800 (dev kit)          |
| Assembled + premium enclosure              | ~$1200          | ~$1200                  | ~$1200                   |
| Enterprise tier                            | ~$2000          | ~$2000                  | ~$2000                   |
| **Software (Ongoing)**                     |                 |                         |                          |
| Base software                              | Included        | Included                | Included                 |
| Premium model access                       | N/A             | Included higher quality | Custom deployment        |
| Advanced NPU features                      | Auto-enabled    | Auto-enabled            | Full API access          |
| Priority support                           | N/A             | Email support           | Phone + SLA              |
| **Setup Costs**                            |                 |                         |                          |
| Time to productive                         | 2 minutes       | 10 minutes              | 1-2 hours (better tools) |
| Pre-configured options                     | N/A             | Yes ($50 setup service) | Yes (enterprise config)  |
| **Running Costs**                          |                 |                         |                          |
| Electricity (~10W active, optimized sleep) | ~$6/year        | ~$6/year                | ~$6/year                 |
| Premium battery (longer life)              | ~$30/3 years    | ~$30/3 years            | ~$30/3 years             |
| **Total 3-Year TCO**                       |                 |                         |                          |
| Dev kit path                               | ~$810           | ~$810-900               | ~$810-900                |
| Assembled path                             | ~$1210          | ~$1210-1300             | ~$1210-1300              |
| Enterprise + support                       | N/A             | ~$2100-2300             | ~$2100-2500              |


---

## 8. Configuration Recommendations by Segment

### 8.1 Basic Tier Configuration Matrix (Chat/Voice/Vision - No RAG)


| Configuration        | Casual Users               | Power Users                                 | Developers                                  |
| -------------------- | -------------------------- | ------------------------------------------- | ------------------------------------------- |
| **Base Hardware**    |                            |                                             |                                             |
| Board                | Raspberry Pi CM5 (8GB RAM) | Raspberry Pi CM5 (16GB RAM)                 | Raspberry Pi CM5 (16GB RAM)                 |
| Storage              | 64GB eMMC                  | 64GB eMMC + NVMe M.2 slot                   | 128GB NVMe SSD                              |
| Audio                | Single MEMS mic + speaker  | 3-mic array + quality speaker               | 3-mic array + quality speaker               |
| Physical Interface   | LED + button (no display)  | LED + button + optional e-ink (diagnostics) | LED + button + optional e-ink (diagnostics) |
| Battery              | 5000mAh (2-3 hours)        | 10000mAh (3-4 hours)                        | 10000mAh (3-4 hours)                        |
| Enclosure            | Plastic, compact           | Aluminum + plastic, premium                 | Aluminum, developer edition                 |
| **Software Config**  |                            |                                             |                                             |
| Default Model        | Llama 3.2 3B (Q4)          | Llama 3.2 3B + Phi-3 Mini                   | All available + custom slots                |
| API Access           | ❌ Disabled                 | ✅ Read-only                                 | ✅ Full admin                                |
| Pre-installed Skills | 5 basic                    | 15 curated + marketplace                    | All + dev tools                             |
| SSH Access           | ❌ Disabled                 | ❌ Disabled                                  | ✅ Enabled                                   |
| Auto-updates         | Enabled (manual trigger)   | Enabled                                     | Optional, manual control                    |
| Cloud sync           | ❌ Disabled                 | Optional (user configured)                  | User choice                                 |
| **Support Level**    |                            |                                             |                                             |
| Documentation        | User guide                 | User + advanced guide                       | Full technical docs                         |
| Community            | Forum access               | Forum + Discord                             | GitHub + early access                       |
| Direct support       | Self-service               | Email (48h)                                 | Priority (24h)                              |
| **Price Points**     |                            |                                             |                                             |
| DIY Kit              | $199                       | $299                                        | $349                                        |
| Assembled            | $399                       | $499                                        | $599                                        |
| Premium              | N/A                        | $899                                        | $999                                        |


**Why No RAG?** Optimized for cost and simplicity - focused on chat, voice, and vision capabilities without document storage overhead.

---

### 8.2 Premium Tier Configuration Matrix (With Full RAG)


| Configuration           | Power Users (RAG Enabled)                 | Developers (RAG Enabled)              | Enterprise (RAG + Clustering)                 |
| ----------------------- | ----------------------------------------- | ------------------------------------- | --------------------------------------------- |
| **Base Hardware**       |                                           |                                       |                                               |
| Board                   | Raspberry Pi CM5 (16GB RAM)               | Raspberry Pi CM5 (16GB RAM)           | Raspberry Pi CM5 (16GB RAM) + NVMe cluster    |
| Storage                 | 128GB NVMe SSD (100GB docs + 28GB system) | 256GB NVMe SSD                        | 256GB NVMe + ext storage + clustering         |
| Audio                   | 3-mic array + quality speaker             | 3-mic array + premium speaker         | 3-mic array + line out + USB audio            |
| Physical Interface      | LED + button + e-ink status               | LED + button + diagnostic port        | LED + button + serial console                 |
| Battery                 | 10000mAh (4-6 hours)                      | 12000mAh (5-7 hours)                  | 12000mAh hot-swap (5-7 hours)                 |
| Enclosure               | Aluminum, premium                         | Aluminum, ruggedized                  | Aluminum, enterprise-grade                    |
| **AI Capabilities**     |                                           |                                       |                                               |
| Chat/Voice/Vision       | ✅ Llama 3.2 3B                            | ✅ Multi-model + custom                | ✅ Multi-model + fine-tuning support           |
| RAG/Semantic Search     | ✅ **ChromaDB + 50GB document corpus**     | ✅ **ChromaDB + 100GB corpus**         | ✅ **ChromaDB + unlimited + federated search** |
| Document Upload         | ✅ Upload via PWA                          | ✅ SMB/NFS + PWA                       | ✅ Full file system + API integration          |
| OCR/Document Processing | ✅ Tesseract OCR pipeline                  | ✅ OCR + table extraction              | ✅ OCR + forms + handwriting                   |
| Vector Search           | ✅ Embeddings + similarity search          | ✅ Custom embeddings + filters         | ✅ Multi-index + cross-device search           |
| **Software Config**     |                                           |                                       |                                               |
| Database                | SQLite + ChromaDB                         | SQLite + ChromaDB + optional external | SQLite + ChromaDB + custom backends           |
| Skills/Tools            | 20+ skills (incl. file tools)             | 30+ skills + custom skill dev         | Full marketplace + enterprise tools           |
| Agent Capabilities      | Time triggers + basic file watch          | Full agent with complex workflows     | Multi-agent orchestration                     |
| API Access              | ✅ Full API                                | ✅ Full API + MCP admin                | ✅ Enterprise API + audit logging              |
| SSH Access              | ❌ No                                      | ✅ Full SSH                            | ✅ Full SSH + enterprise auth                  |
| **Support Level**       |                                           |                                       |                                               |
| Support                 | Email (24h)                               | Priority (12h)                        | SLA (4h) + dedicated support                  |
| Warranty                | 2 years                                   | 2 years + extended                    | 3 years + next-day replacement                |
| **Price Points**        |                                           |                                       |                                               |
| DIY Kit                 | $599                                      | $749                                  | $999 (bulk pricing)                           |
| Assembled               | $899                                      | $1099                                 | $1499                                         |


**RAG Value Proposition**: 

- Power Users: "Personal knowledge base" - upload documents, ask questions, get cited answers
- Developers: "Document analysis platform" - build apps on top of local document intelligence
- Enterprise: "Private document intelligence" - process sensitive documents without cloud dependency

### 8.2 Premium Configuration Matrix (Snapdragon 8 Gen 3)


| Configuration       | Casual Users                   | Power Users                   | Developers                          |
| ------------------- | ------------------------------ | ----------------------------- | ----------------------------------- |
| **Base Hardware**   |                                |                               |                                     |
| Board               | Snapdragon 8 Gen 3 Dev Kit     | Snapdragon 8 Gen 3 Dev Kit    | Custom Snapdragon board             |
| RAM                 | 12GB LPDDR5X                   | 16GB LPDDR5X                  | 16GB LPDDR5X                        |
| Storage             | 128GB UFS                      | 256GB UFS                     | 256GB UFS + SD expansion            |
| NPU                 | Hexagon (45 TOPS)              | Hexagon (45 TOPS)             | Hexagon (45 TOPS)                   |
| Audio               | 3-mic array + premium speaker  | 3-mic array + premium speaker | 3-mic array + line out              |
| Physical Interface  | LED + button + optional e-ink  | LED + button + optional e-ink | LED + button + USB-C serial console |
| Battery             | 8000mAh                        | 12000mAh                      | 12000mAh (hot-swappable)            |
| Cooling             | Passive + graphite             | Passive + vapor chamber       | Active fan (controlled)             |
| **Software Config** |                                |                               |                                     |
| Default Model       | Llama 3.2 3B (NPU accelerated) | Llama 3.2 3B + Mistral 7B     | 4-5 concurrent models               |
| Voice               | NPU-accelerated Whisper        | NPU-accelerated + wake word   | Custom pipelines                    |
| Vision              | Real-time NPU vision           | Real-time + batch processing  | Custom CV models                    |
| API Access          | Limited                        | Full                          | Full + custom endpoints             |
| **Performance**     |                                |                               |                                     |
| Tokens/sec          | 50-80 (NPU boosted)            | 50-80                         | 50-80                               |
| Vision latency      | 2-3 seconds                    | 2-3 seconds                   | 1-2 seconds (optimized)             |
| Voice latency       | <300ms                         | <300ms                        | <200ms                              |
| Battery (active)    | 4-6 hours                      | 4-6 hours                     | 3-5 hours (higher compute)          |
| **Support Level**   |                                |                               |                                     |
| Support             | Standard                       | Premium                       | Enterprise SLA                      |
| Warranty            | 1 year                         | 2 years                       | 3 years + replacement               |
| **Price Points**    |                                |                               |                                     |
| Dev Kit             | $799                           | $799                          | $799                                |
| Assembled           | $1299                          | $1499                         | $1799                               |
| Enterprise          | N/A                            | $1999                         | $2499 (with SLA)                    |


---

## 9. Decision Guide

### Which Configuration Should You Choose?


| Your Profile                                      | Recommended Path                                             | Budget |
| ------------------------------------------------- | ------------------------------------------------------------ | ------ |
| **"I just want private AI chat, no hassle"**      | Casual + CM5 + Assembled ($599)                              | $600   |
| **"I'm technical but want it to just work"**      | Power User + CM5 + Assembled ($699)                          | $700   |
| **"I want the best experience, money no object"** | Power User + Snapdragon + Assembled ($1499)                  | $1500  |
| **"I'm building apps on top of this"**            | Developer + CM5 + DIY ($399)                                 | $400   |
| **"Enterprise air-gapped deployment"**            | Developer + Snapdragon + Enterprise ($2499)                  | $2500  |
| **"I'm a maker/hacker, love tinkering"**          | Developer + CM5 + DIY + accessories ($500)                   | $500   |
| **"I need 8+ hour battery life"**                 | Wait for: Power User + Snapdragon + Extended Battery ($1599) | $1600  |
| **"I want to try before investing"**              | Start: Casual + CM5 + DIY ($299), upgrade later              | $300   |


---

## 10. Performance Expectations Summary


| Scenario                 | Expected Performance   | Notes                                         |
| ------------------------ | ---------------------- | --------------------------------------------- |
| **Simple chat**          | 25-35 tokens/second    | Streaming, feels instant                      |
| **Complex reasoning**    | 10-20 tokens/second    | "Thinking mode" - acceptable with UI feedback |
| **Image description**    | 5-10 seconds per image | Show progress indicator                       |
| **Voice command**        | < 1 second end-to-end  | Wake word → STT → inference → TTS             |
| **Cold boot to ready**   | 15-30 seconds          | Model loading dominates                       |
| **Wake from sleep**      | 1-3 seconds            | RAM suspend, model stays loaded               |
| **Active battery life**  | 2-4 hours              | Continuous use                                |
| **Standby battery life** | 1-4 weeks              | Hibernate to disk option for longer           |


---

## 11. Items to Confirm (Updated)

### User Experience Decisions

1. Should Casual Users have *any* API access (read-only for basic integrations)?
2. Power User tier: Should we include optional native apps or stick to PWA-only?
3. Developer tier: Should we offer pre-configured "appliances" or focus on DIY kits?
4. Should there be a "Family" tier (multiple user profiles on one device)?

### Business Model Decisions

1. Skill marketplace pricing: Revenue share % for third-party developers?
2. Cloud sync pricing: Per-device or per-user? Self-hosted option?
3. Upgrade path: Trade-in program for DIY → Assembled → Premium?
4. Support tiers: Community-only for DIY, paid for assembled/premium?

### Technical Decisions

1. **Physical interface standardization**: Should all tiers use identical LED/button layout for consistency, or tier-specific (e.g., developer tier adds diagnostic port)?
2. Enterprise: Pre-configured with specific compliance (HIPAA, SOC2) or customizable?

---

*Report generated: April 6, 2026*
*Based on: 01_Requirements_Clarification_Report.md*
*Status: Pending hardware/software/business decisions (Section 11)*