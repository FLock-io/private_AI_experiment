# Requirements Clarification Report

## 1. Requirement Understanding

The goal is to build a **Private AI Appliance** - a portable, self-contained AI system that provides direct, secure access to AI capabilities without requiring internet connectivity. The device functions as an "AI companion" that users can physically carry and connect to via multiple methods (wired, wireless, Bluetooth), with zero-setup for basic use and advanced API access for developers.

### Core Value Propositions

- **Privacy-first**: Personal data never leaves the device (unless explicitly configured)
- **Offline-capable**: Full AI functionality without internet dependency
- **Zero-friction access**: Immediate AI access without software installation
- **Enterprise-ready**: Support for custom models, regulated industries, and air-gapped environments

---

## 2. Requirement Confirmation

### 2.1 Functional Requirements

#### Core AI Capabilities

**Universal (All Tiers)**:

- Text chat interface with conversational AI
- Code generation and assistance
- Image understanding and analysis (vision/multimodal)
- Voice input (speech-to-text) and output (text-to-speech)
- **OCR (Optical Character Recognition) - Single image text extraction** - **NEW: Now in Basic tier**

**Premium/Enterprise Only**:

- Document analysis and RAG (Retrieval-Augmented Generation) - **Tiered: Basic tier excluded**
- Advanced document processing (OCR batch processing, indexing, semantic search) - **Premium/Enterprise only**
- **OCR table, formula, and chart recognition** - **Premium tier advanced OCR features**

#### Connectivity Modes

- **Basic (Zero-Setup)**: 
  - Physical button to initiate connection
  - Companion app discovers and confirms connection
  - Immediate access to chat and AI capabilities via app
  - Support for wired, wireless, and Bluetooth connections
- **Advanced (API Access)**:
  - REST API and/or WebSocket for programmatic access
  - Protocol support to be determined based on use case
  - Integration with user code, tools, and external systems

#### Agent Behavior

- 24/7 autonomous agent capability when device is active
- "Close cover" physical action triggers sleep/hibernation
- Power/compute conservation mode during idle periods
- Active mode triggered by scheduled time or conditions
- Optional interaction with external systems (smart home, local DB, cloud when available)

#### Model Management

- Runs lightweight local models on-device
- Ability to download and configure different AI models with specific capabilities
- Optional connection to centralized/decentralized model marketplace
- Support for user-provided custom/fine-tuned models

#### Skill System

- Support for Agent Skill.md files (Codex/Cursor-style skills)
- Tool configurations and MCP (Model Context Protocol) features
- Skills acquired via:
  - Curated marketplace with accredited/approved offerings
  - User-created skills
  - Accredited third-party developers

#### Data & Storage

- All user data stored on user-specified device
- Ephemeral session option available
- Optional persistence for learned preferences/context
- Optional cloud sync only when explicitly enabled and online

#### Multi-User & Collaboration

- One device per user (primary use case)
- Support for professional collaboration scenarios
- Capability for multiple agents/AIs from different users to co-work and share information

### 2.2 Preferred Tech Stack

#### Hardware

- **Target form factor**: No larger than small tablet (e.g., 7-10 inches)
- **Power**: Preferably no additional battery or cable & charger (built-in rechargeable)
- **Reference platforms**: 
  - Production: Single standardized hardware
  - Demo/development: Multiple device types for flexibility

#### Software

- **OS**: Linux-based (likely custom distro or containerized)
- **Model runtime**: ONNX Runtime, llama.cpp, or vLLM for local inference
- **API layer**: To be determined (OpenAI-compatible API, custom REST, WebSocket)
- **App ecosystem**: Cross-platform companion app (iOS, Android, desktop)
- **Skill system**: Markdown-based skill definitions (Codex/Cursor compatible)

#### Model Support

- Lightweight models (1B-7B parameters, quantized)
- Multimodal capable (vision + language)
- Support for GGUF, ONNX, and other efficient formats

### 2.2.1 OCR Task Specification (NEW)

#### OCR Capabilities by Tier


| Feature                 | Basic Tier                         | Premium Tier            | Enterprise Tier          |
| ----------------------- | ---------------------------------- | ----------------------- | ------------------------ |
| **OCR Model**           | PaddleOCR-VL-1.5 (0.9B)            | PaddleOCR-VL-1.5 (0.9B) | PaddleOCR-VL-1.5 (0.9B)  |
| **Single image OCR**    | ✅ Max 10MB                         | ✅ Max 50MB              | ✅ Max 100MB              |
| **Batch OCR**           | ❌                                  | ✅ Up to 10 files        | ✅ Unlimited              |
| **Table recognition**   | ❌                                  | ✅                       | ✅                        |
| **Formula recognition** | ❌                                  | ✅                       | ✅                        |
| **Chart recognition**   | ❌                                  | ✅                       | ✅                        |
| **Seal recognition**    | ❌                                  | ❌                       | ✅                        |
| **RAG integration**     | ❌                                  | ✅ Auto-index            | ✅ Auto-index + federated |
| **Supported formats**   | PNG, JPG, JPEG, WEBP, GIF          | + PDF, TIFF             | + DOCX, scanned docs     |
| **Max pages**           | 1                                  | 100                     | Unlimited                |
| **Languages**           | 20+ (Zh, En, Ja, Ko, Ar, Hi, etc.) | 20+                     | 20+ + custom             |


**OCR Model Details:**

- **Model**: PaddlePaddle/PaddleOCR-VL-1.5
- **Parameters**: 0.9B (958M)
- **Size**: ~1.2GB (GGUF Q4_K_M) to ~1.9GB (BF16)
- **License**: Apache 2.0 (commercial use permitted)
- **Benchmarks**: 94.5% on OmniDocBench v1.5 (SOTA)
- **Format**: Safetensors + GGUF available for llama.cpp compatibility

### 2.3 Data Scale

#### Basic Tier (Chat/Voice/Vision + OCR)

- **Concurrent users**: 1 user per device
- **Local storage**: Sufficient for model weights (2-4GB + 1.2GB OCR), conversation history, basic user data (20-40GB total) - **Updated: OCR adds ~1.2GB**
- **Memory**: Sufficient for model inference (4-8GB RAM) - **Note: 8GB minimum recommended with OCR**
- **Network**: No internet required; local networking only (WiFi AP mode, Bluetooth, wired)

#### Premium/Enterprise Tier (With RAG + Advanced OCR)

- **Concurrent users**: 1 user per device
- **Local storage**: Model weights (4-8GB + 1.2GB OCR) + RAG document storage (up to 100GB) + vector index (64-128GB total) - **Updated: OCR model included**
- **Memory**: Model inference + vector database + OCR (8-16GB RAM) - **Note: 16GB recommended for concurrent OCR+RAG**
- **Network**: No internet required; local networking only (WiFi AP mode, Bluetooth, wired)

### 2.4 Performance Requirements

- **Response time**:
  - Near-instant for simple queries (< 1 second for token generation start)
  - Thinking mode available for complex reasoning (user-initiated or automatic)
  - Support for connecting to "bigger AI" via network when available for heavy tasks
- **Streaming**: Token-by-token streaming for chat responses
- **Voice latency**: < 500ms for voice input processing
- **Cold start**: < 10 seconds from button press to ready state
- **OCR latency** (NEW):
  - Single image (1 page): < 3 seconds for text extraction
  - Complex layouts (tables/forms): < 5 seconds
  - Batch processing (Premium): 10-50 pages/minute
- **OCR accuracy** (NEW):
  - Printed text: > 95% accuracy
  - Handwritten text: > 75% accuracy
  - Tables: Structure preservation > 90%

### 2.5 Quality Standards

- **Reliability**: 99%+ uptime for local operations
- **Safety**: Content filtering configurable (can be disabled for air-gapped use)
- **Security**: 
  - Encrypted storage for any persisted data
  - Secure pairing for device connections
  - No data leakage to external services (by default)
- **Accessibility**: Voice-first option for hands-free use

### 2.6 Deployment Environment

- **Primary**: Portable/edge device operating in offline/air-gapped environments
- **Target locations**:
  - Constrained network environments (legal offices, healthcare facilities, remote sites)
  - Safety & rescue operations
  - Educational/exam settings
  - Tourism (travel without roaming/internet)
- **Power**: Battery-powered with conservation modes

### 2.7 Non-Functional Requirements

#### Security & Privacy

- Complete data sovereignty (user owns all data)
- No telemetry or analytics without explicit opt-in
- Tamper-evident design for regulated industries
- Optional audit logging for compliance scenarios

#### Maintainability

- Over-the-air (local network) updates when connected
- Modular skill system for extensibility
- Clear separation between core system and user data/skills

#### Scalability

- Skills ecosystem can grow via marketplace
- Model can be swapped/upgraded
- Hardware platform can evolve while maintaining software compatibility

#### Compliance

- HIPAA considerations for healthcare use case
- Legal privilege considerations for law use case
- Educational/testing environment compliance (no internet = no cheating)

---

## 3. Technical Constraints

### Hardware Constraints

- **Cost target**: $1000 retail price point
- **Size**: Tablet-size or smaller (portable, pocketable if possible)
- **Power**: Battery-powered, must implement aggressive power management
- **Compute**: Limited to mobile/embedded-class processors (ARM, RISC-V, or low-power x86)
- **Storage**: Flash-based, limited to available space for multiple models

### Model Constraints

- Must run quantized/efficient models (GGUF, INT4/INT8)
- No reliance on cloud GPU or large server infrastructure
- Must function completely offline (no API fallbacks required)

### Connectivity Constraints

- Must support multiple simultaneous connection methods
- Must not require internet for any core functionality
- Zero-setup mode implies no driver installation or complex pairing

### Power Constraints

- Active mode: Higher power consumption during inference
- Idle mode: Aggressive sleep states when not in use
- Physical "close cover" mechanism must be reliable trigger

---

## 4. Non-Technical Constraints

### Business Model

- **Hardware**: One-time purchase (~$1000)
- **Software**: Subscription model for skill marketplace, model updates, or premium features
- **Skills marketplace**: Revenue share with accredited developers

### Regulatory

- May require certifications for different markets (FCC, CE, etc.)
- Healthcare/legal use cases may require specific compliance validations
- Educational use may require certification for exam-environment acceptance

### Market Positioning

- Competes with: Smartphone AI assistants (Siri, Google Assistant) but with privacy/offline differentiation
- Differentiated from: Cloud-based AI services (ChatGPT, Claude) by being offline/local
- Adjacent to: Edge AI devices (Rabbit R1, Humane Pin) but with focus on private/constrained environments

---

## 5. Items to Confirm

### High Priority

1. **Specific hardware platform**: Raspberry Pi CM5? Qualcomm Snapdragon? Custom board? Intel N100?
2. **Battery requirements**: What is target battery life for active use vs. standby?
3. **API specification**: Should we adopt OpenAI API compatibility for easier developer adoption?
4. **Voice stack**: Local whisper for STT? Piper/coqui for TTS? Or cloud-dependent with local option?
5. **Companion app**: Web-based (PWA) or native apps for each platform?

### Medium Priority

1. **Initial model selection**: Which specific open-source models at launch? (Llama, Mistral, Phi, Qwen, etc.)
2. **Skill marketplace infrastructure**: Self-hosted? Centralized with local sync option?
3. **Storage capacity**: How much built-in storage for models + user data?
4. **Physical interface**: Touchscreen? E-ink? LED indicators only? Voice-only?
5. **Cooling strategy**: Passive only? Active fan for sustained inference?

### Lower Priority

1. **Multi-language support**: Which languages at launch?
2. **Accessibility features**: Screen reader compatibility, voice-first navigation
3. **Data export**: How do users extract their data from the device?
4. **Warranty & support**: Hardware warranty duration? Software support lifecycle?
5. **Custom model hosting**: Will you provide infrastructure for custom model distribution?
6. **OCR pricing strategy**: Should Basic tier OCR be included or a paid add-on?
7. **OCR language prioritization**: Which of 20+ languages to validate first?
8. **OCR retention policy**: Should OCR results be stored or ephemeral?

---

## 6. Target Use Case Summary

### Universal Use Cases (All Tiers)


| Use Case                        | Key Features                          | Success Criteria                               |
| ------------------------------- | ------------------------------------- | ---------------------------------------------- |
| Privacy-conscious consumers     | Offline operation, no data sharing    | User feels in complete control of data         |
| Safety & rescue                 | Portable, rugged, voice interface     | Works in disaster zones without infrastructure |
| Remote/off-grid work            | Battery-powered, no internet required | Full functionality 100% offline                |
| Education/exams                 | Internet-free, proctor-friendly       | Accepted by testing institutions               |
| Tourism                         | Portable, multilingual, no roaming    | Enhances travel without connectivity costs     |
| Creative writing                | AI assistant for composing text       | Natural, helpful writing companion             |
| Personal productivity           | Q&A, reminders, planning              | Reliable daily assistant                       |
| **Document digitization (NEW)** | **OCR for photos, receipts, notes**   | **Accurate text extraction from images**       |
| **Photo text extraction (NEW)** | **Camera-to-text for signs, menus**   | **Quick text capture in foreign countries**    |


### Premium/Enterprise Use Cases (RAG Enabled)


| Use Case                    | Key Features                                 | Success Criteria                               |
| --------------------------- | -------------------------------------------- | ---------------------------------------------- |
| Legal (constrained network) | Document analysis, secure storage, RAG       | Meets client privilege requirements            |
| Healthcare (HIPAA)          | Local data only, RAG on patient records      | Compliant with patient data regulations        |
| Research/Analysis           | Large document corpus analysis               | Find insights across document collections      |
| Knowledge management        | Personal knowledge base with semantic search | Organize and retrieve information easily       |
| Enterprise document review  | Contract analysis, compliance checking       | Process large document volumes privately       |
| Custom model hosting        | Easy model swapping, API access              | Users can deploy proprietary/fine-tuned models |


---

## 7. Next Steps

After confirming the items above, the typical development path would be:

1. **Technical Research**: Evaluate hardware platforms, model performance on target hardware, battery life tradeoffs
2. **Architecture Design**: System architecture, software stack, API design, security model
3. **Prototype Validation**: Build proof-of-concept on reference hardware, validate core use cases
4. **Risk Assessment**: Identify technical, regulatory, and market risks
5. **Quality Assurance Strategy**: Testing approach for hardware, software, and compliance
6. **Implementation**: Production hardware design, software development, marketplace infrastructure

---

*Report generated: April 6, 2026*
*Status: Pending confirmation of Items to Confirm (Section 5)*