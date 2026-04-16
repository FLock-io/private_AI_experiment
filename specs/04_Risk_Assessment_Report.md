# Risk Assessment Report

## Executive Summary

This risk assessment covers the **Private AI Appliance** project across both **Basic Tier** (chat/voice/vision) and **Premium/Enterprise Tier** (with RAG). Key high-risk areas include model quality perception, thermal management under sustained load, and RAG accuracy for the Premium tier. The project has a solid technical foundation but requires careful attention to user experience expectations and hardware thermal design.

---

## 1. Technical Risks

### 1.1 Model Quality Perception Gap

- **Risk level**: **HIGH**
- **Impact scope**: All tiers, user adoption, product reputation
- **Probability**: **HIGH**
- **Description**: Users comparing on-device Llama 3.2 3B (3B parameters) to cloud GPT-4/Claude may perceive significantly lower quality. This is the #1 risk to product success - users expect "state of the art AI" as marketed, but 3B models, while impressive, have clear limitations in reasoning, coding, and long-context coherence.
- **Mitigation measures**:
  1. **Set clear expectations in marketing**: Emphasize "private AI" over "GPT-4 quality"
  2. **Curate excellent prompts**: Ship with 50-100 battle-tested prompts that work well with 3B models
  3. **Implement "thinking mode"**: Allow users to trigger slower, deeper reasoning on demand
  4. **Offer "bigger AI via network" fallback**: When internet available, route to cloud for heavy tasks
  5. **Premium tier larger models**: Mistral 7B or Llama 3.1 8B as quality option
  6. **Show benchmarks transparently**: "3B model = 70% GPT-4 on general QA, faster, private"
- **Monitoring metrics**:
  - Net Promoter Score (NPS) vs expectation survey
  - "Quality complaint" rate in support tickets
  - "Bigger AI via network" usage rate (indicator of dissatisfaction)
  - Comparison requests in chat logs (if telemetry opted-in)
- **Degradation strategy**:
  - If quality complaints exceed 15% in first month, fast-track Premium tier with larger models
  - Prepare blog post explaining on-device AI tradeoffs
  - Offer free cloud credits for users who want both
- **Alerting mechanism**:
  - Weekly quality sentiment analysis from support channels
  - Automated flag if >10% reviews mention "not as smart as ChatGPT"

---

### 1.2 Vision Understanding Performance (Basic + Premium)

- **Risk level**: **MEDIUM**
- **Impact scope**: User experience for multimodal features
- **Probability**: **MEDIUM**
- **Description**: Llama 3.2's vision capabilities are less tested on ARM/embedded hardware than text. CLIP-style vision encoders may be slower than expected, causing 10-20 second delays for image description vs. expected 5-10 seconds.
- **Mitigation measures**:
  1. **Downsample aggressively**: 512x512 max input resolution for speed
  2. **Progress indicators**: Show "analyzing image..." with visual progress
  3. **Cache embeddings**: Store vision embeddings for repeated analysis
  4. **Async pre-processing**: Start vision encoder while user framing photo
  5. **Fallback to text**: If vision fails, graceful "I couldn't analyze this image"
- **Monitoring metrics**:
  - Average vision latency per image size
  - Vision timeout rate (>15s considered failure)
  - User cancellation rate during vision processing
- **Degradation strategy**:
  - If >5s latency consistently, switch to lower resolution pipeline
  - Offer "describe this image" button (user-initiated) vs auto-analysis
- **Alerting mechanism**:
  - Performance telemetry (opt-in) showing p95 vision latency
  - Support ticket pattern "vision is slow"

---

### 1.3 RAG Accuracy and Hallucination (Premium/Enterprise Tier)

- **Risk level**: **HIGH**
- **Impact scope**: Premium tier adoption, enterprise trust
- **Probability**: **MEDIUM**
- **Description**: RAG (Retrieval-Augmented Generation) requires precise retrieval + accurate citation. Small models (3B) may hallucinate even with provided context, or fail to cite correctly. Legal/enterprise users depend on accurate document understanding.
- **Mitigation measures**:
  1. **Strict citation enforcement**: Prompt engineering to require [1], [2] citations
  2. **Relevance thresholds**: Only inject context with similarity >0.75
  3. **Citation verification**: Post-process response to verify all citations match retrieved chunks
  4. **Hybrid search**: Combine semantic + keyword for better recall
  5. **Source highlighting**: Show exact text used in sidebar (human verifiable)
  6. **Testing corpus**: 100-document test suite with known-answer questions
- **Monitoring metrics**:
  - Citation accuracy (manual audit 1% of RAG queries)
  - Hallucination rate on test corpus
  - User "this is wrong" feedback rate on RAG responses
  - Citation click-through rate (are users checking sources?)
- **Degradation strategy**:
  - If citation accuracy <90%, disable auto-RAG, require user confirmation to use docs
  - Add "verify with source" button that highlights text in document
- **Alerting mechanism**:
  - Weekly RAG quality audit
  - Alert if >5% of citations found incorrect in spot checks

---

### 1.4 OCR Accuracy for Document Processing (UPDATED: All Tiers with PaddleOCR-VL-1.5)

- **Risk level**: **MEDIUM → LOW** (reduced with PaddleOCR-VL-1.5)
- **Impact scope**: All tiers (Basic OCR + Premium/Enterprise RAG), document workflows
- **Probability**: **MEDIUM → LOW** (94.5% OmniDocBench accuracy)
- **Description**: 
  - **BEFORE**: Tesseract OCR had limitations with complex layouts, handwriting, low-quality scans. Bad OCR → bad chunks → bad RAG results.
  - **AFTER**: PaddleOCR-VL-1.5 (94.5% OmniDocBench) significantly improves accuracy, but edge cases remain (extreme handwriting, damaged documents, non-standard layouts)
- **Residual Risks**:
  1. **Handwriting accuracy**: 75% for handwriting vs 95%+ for printed (still better than Tesseract's ~60%)
  2. **Model maturity**: Released March 2026 - limited real-world edge case testing
  3. **Resource contention**: OCR model + chat model + RAG may strain 8GB Basic tier
  4. **Language gaps**: 20+ languages covered but rare scripts/dialects may have lower accuracy
- **Mitigation measures**:
  1. **Confidence scoring**: PaddleOCR provides confidence per character; flag <80% overall
  2. **Hybrid fallback**: Keep Tesseract as "fast mode" for simple text-only documents
  3. **Layout preservation**: Use PaddleOCR's structure output for tables, formulas
  4. **Image preprocessing**: Deskew, denoise, contrast enhance before OCR (universal benefit)
  5. **PDF text layers**: Prefer embedded text over OCR when available
  6. **Quality warnings**: Show "OCR confidence 85% - review recommended"
  7. **Tier-specific limits**: Basic tier limited to single image (prevents resource exhaustion)
  8. **Model warmup**: Pre-load OCR model to avoid cold-start latency
- **Monitoring metrics**:
  - Average OCR confidence by document type (target >90% printed, >75% handwritten)
  - PaddleOCR-VL vs Tesseract accuracy comparison (A/B testing)
  - RAG failure rate on scanned vs. digital PDFs (target <5% degradation)
  - User manual correction rate (target <10% of documents)
  - OCR latency (target <4s for single image, <10s for 10-page batch)
- **Degradation strategy**:
  - If OCR confidence <75%: Flag for manual review, don't auto-index to RAG
  - If resource pressure detected: Queue OCR jobs, show "processing" indicator
  - If model fails to load: Fallback to Tesseract with quality warning
  - If batch processing fails mid-way: Resume from checkpoint, don't restart
- **Alerting mechanism**:
  - Weekly OCR quality report by document type and tier
  - Alert if >15% of documents have confidence <75% (vs. previous 70% threshold)
  - Alert if OCR latency >5s consistently (resource contention signal)
  - Alert if PaddleOCR-VL crash rate >1% (stability monitoring)

---

### 1.5 Hardware Supply Chain Volatility

- **Risk level**: **MEDIUM**
- **Impact scope**: Production scaling, cost targets
- **Probability**: **MEDIUM**
- **Description**: Raspberry Pi CM5 supply historically volatile. 2021-2023 shortages were severe. If CM5 unavailable, switching to RK3588 requires significant software porting (different GPU, NPU, boot process).
- **Mitigation measures**:
  1. **Dual-source design**: PCB carrier designed to accommodate both CM5 and RK3588S (same footprint, similar pinout)
  2. **Pre-order strategy**: Crowdfunding/early orders to gauge demand and secure allocation
  3. **Buffer stock**: 3-6 month component inventory once production starts
  4. **Alternative vendors**: Radxa, Banana Pi as secondary sources
  5. **Modular architecture**: llama.cpp abstracts hardware; can port to new ARM boards
- **Monitoring metrics**:
  - Raspberry Pi CM5 lead time from distributors
  - RK3588 availability and pricing
  - Secondary market Pi pricing (indicator of shortage)
- **Degradation strategy**:
  - If CM5 unavailable >3 months, pivot to RK3588 with extended software timeline
  - Release "bring your own Pi" DIY kit while waiting for allocation
- **Alerting mechanism**:
  - Weekly supply chain check with major distributors
  - Alert if lead time exceeds 8 weeks

---

### 1.6 Voice Recognition Accuracy in Real Environments

- **Risk level**: **MEDIUM**
- **Impact scope**: Hands-free use, accessibility
- **Probability**: **MEDIUM**
- **Description**: Whisper Base works well in quiet environments but struggles with background noise, multiple speakers, accents not in training data. Single MEMS mic (Basic tier) has limited noise rejection.
- **Mitigation measures**:
  1. **Beamforming array** (Power/Developers): 3-mic array for noise rejection
  2. **VAD pre-filter**: Voice Activity Detection to ignore non-speech
  3. **Confidence threshold**: Re-prompt if confidence <0.6
  4. **Push-to-talk default**: Simple button press ensures quiet environment
  5. **Accent adaptation**: Optional fine-tuning on user voice (Premium tier)
  6. **Fallback to text**: Always allow typing if voice fails
- **Monitoring metrics**:
  - Word Error Rate (WER) in different noise conditions
  - User retry rate (same command repeated)
  - Voice vs. text usage ratio
  - Cancellation rate mid-transcription
- **Degradation strategy**:
  - If accuracy <80% in field, default to push-to-talk only (no wake word)
  - Ship firmware update with improved VAD
- **Alerting mechanism**:
  - Support ticket analysis for "voice not working"
  - Quarterly WER testing in lab

---

### 1.7 PWA Offline-First Reliability

- **Risk level**: **MEDIUM**
- **Impact scope**: Zero-setup promise, user experience
- **Probability**: **LOW**
- **Description**: PWA must work reliably on first load without internet. Service worker caching, captive portal detection, and local WiFi hotspot creation must be flawless across iOS, Android, Windows, macOS.
- **Mitigation measures**:
  1. **Extensive testing matrix**: iOS 15-17, Android 10-14, Chrome, Safari, Firefox
  2. **Graceful captive portal handling**: Auto-redirect if OS detects portal
  3. **QR code fallback**: If WiFi captive portal fails, show QR with direct URL
  4. **Bluetooth LE backup**: If WiFi fails, BLE for discovery
  5. **Cache manifest versioning**: Ensure service worker updates correctly
  6. **No external dependencies**: All assets served from device, no CDN
- **Monitoring metrics**:
  - First-connection success rate (target: >95%)
  - Time to first chat (target: <10s from WiFi connect)
  - Browser-specific failure rates
- **Degradation strategy**:
  - If PWA fails, fallback to simple HTTP page with instructions
  - Offer downloadable "desktop app" wrapper (Electron/Tauri) for power users
- **Alerting mechanism**:
  - Automated first-connect testing on CI
  - Support escalation if >5% first-connect failures

---

### 1.8 Battery and Thermal Throttling Under Sustained Load

- **Risk level**: **HIGH**
- **Impact scope**: Performance, hardware longevity, safety
- **Probability**: **HIGH**
- **Description**: Continuous AI inference generates heat. Without active cooling (Basic tier), CPU throttles at 85°C, dropping from 25 tok/sec to <10 tok/sec. Battery drain during sustained use (2-4 hours) may exceed safe discharge rates.
- **Mitigation measures**:
  1. **Thermal design**: Passive graphite sheets, thermal vias, heatsink on SoC
  2. **Active cooling** (Premium): Optional 5V fan, user-controllable speed/noise tradeoff
  3. **Dynamic throttling**: Reduce inference batch size if temp >75°C
  4. **Battery protection**: BMS with temperature cutoff, discharge rate limiting
  5. **User indication**: LED pattern shows thermal throttling active
  6. **Burst vs. sustained**: Design for burst use (5-10 min sessions), not continuous 4 hours
- **Monitoring metrics**:
  - CPU temperature during 30-min stress test
  - Token rate degradation curve
  - Battery temperature during fast discharge
  - Throttle frequency in real-world telemetry
- **Degradation strategy**:
  - If temp >80°C: reduce batch size, increase inter-token delay
  - If battery temp >45°C: pause AI, notify user, resume when cool
  - Offer "battery saver mode" that reduces performance for longer runtime
- **Alerting mechanism**:
  - Thermal telemetry in logs (opt-in)
  - Hardware returns analyzed for thermal damage
  - Battery safety incident response plan

---

## 2. Performance Risks

### 2.1 First Token Latency (Time to First Response)

- **Risk level**: **MEDIUM**
- **Impact scope**: Perceived responsiveness, user patience
- **Probability**: **MEDIUM**
- **Description**: First token generation takes 0.5-2 seconds on CM5. Users accustomed to instant messaging apps may perceive this as "slow" or "frozen".
- **Mitigation measures**:
  1. **Pre-warm model**: Keep LLM loaded in RAM, not disk
  2. **Instant UI feedback**: Show "thinking..." animation within 100ms
  3. **Streaming responses**: First token streams immediately, not batched
  4. **Cache KV**: Preserve context between turns to avoid cold-start
  5. **Optimize model**: Q4 quantization balanced for speed vs. quality
  6. **Smaller model option**: Llama 3.2 1B for near-instant response mode
- **Monitoring metrics**:
  - Time-to-first-token (TTFT) p50, p95, p99
  - User-perceived "slow" complaints
  - Abandonment rate (query sent, no follow-up)
- **Degradation strategy**:
  - If TTFT >2s consistently, switch to faster/smaller model
  - Add "fast mode" toggle in settings
- **Alerting mechanism**:
  - Performance telemetry showing TTFT distribution
  - Support flag if "slow" mentioned >3% of tickets

---

### 2.2 Context Length Limitations

- **Risk level**: **MEDIUM**
- **Impact scope**: Long conversations, document understanding
- **Probability**: **MEDIUM**
- **Description**: 3B models have 4K-8K context limits (vs. 128K for GPT-4). Long conversations hit limit and lose earlier context, causing confusion.
- **Mitigation measures**:
  1. **Conversation summarization**: Auto-summarize at 20-turn mark, keep summary
  2. **Context visualization**: Show "remembering last 50 messages" indicator
  3. **Smart pruning**: Keep user questions, summarize AI responses
  4. **Session suggestions**: "Start new chat" prompt when context full
  5. **Premium larger context**: 8K-16K for 7B/8B models
  6. **External memory**: Use RAG to recall earlier conversation topics
- **Monitoring metrics**:
  - Average conversation length before context issues
  - User reports of "forgetting earlier"
  - Summary trigger frequency
- **Degradation strategy**:
  - Auto-archive conversation, start fresh with summary as system prompt
  - Allow "branch" conversation (fork at point before truncation)
- **Alerting mechanism**:
  - Telemetry on context window utilization
  - User feedback "you said X earlier but now say Y"

---

### 2.3 Vector Search Performance at Scale (Premium Tier)

- **Risk level**: **MEDIUM**
- **Impact scope**: RAG response time with large document libraries
- **Probability**: **MEDIUM**
- **Description**: ChromaDB with 10,000+ chunks may have query latency >500ms. Combined with LLM inference, RAG query could take 5-10 seconds total.
- **Mitigation measures**:
  1. **HNSW indexing**: ChromaDB's approximate nearest neighbor (already default)
  2. **Query caching**: Cache embeddings for identical/recent queries
  3. **Pre-filtering**: Filter by document/KB before vector search
  4. **Async embedding**: Compute query embedding while user typing
  5. **Hybrid search**: Keyword search (fast) + vector (slower) in parallel
  6. **Pagination**: Don't retrieve all 20 chunks, stream top 5 first
- **Monitoring metrics**:
  - Vector search latency vs. chunk count
  - End-to-end RAG latency (query → response)
  - Cache hit rate for query embeddings
- **Degradation strategy**:
  - If search >1s, switch to keyword-only fallback
  - Limit max chunks per KB to maintain performance
- **Alerting mechanism**:
  - Performance regression tests on CI with 10K chunk dataset
  - Alert if p95 search latency >500ms

---

### 2.4 Battery Life Under Various Use Patterns

- **Risk level**: **HIGH**
- **Impact scope**: Portability promise, user satisfaction
- **Probability**: **HIGH**
- **Description**: Active inference drains battery rapidly. 2-4 hours continuous use may disappoint users expecting "all-day" battery like tablets.
- **Mitigation measures**:
  1. **Aggressive sleep**: Auto-sleep after 5 min idle
  2. **Cover switch**: Physical "close cover" → immediate hibernate
  3. **Power modes**: "Performance", "Balanced", "Battery Saver" (user selectable)
  4. **Battery size options**: 5000mAh (light), 10000mAh (heavy), hot-swap
  5. **USB-PD charging**: Fast charge while in use (4 hours use, but can charge)
  6. **Transparent metrics**: Show "~2 hours remaining at current usage"
- **Monitoring metrics**:
  - Average session length vs. battery drain rate
  - Sleep/hibernate frequency
  - User charging interruption rate
  - Battery cycle count longevity
- **Degradation strategy**:
  - Auto-switch to Battery Saver mode at 20%
  - If battery degrades <80% capacity in year 1, offer replacement program
- **Alerting mechanism**:
  - Telemetry on actual battery life vs. spec
  - Support complaints about battery

---

## 3. Data Quality Risks

### 3.1 Document Chunking Strategy Impact on RAG Quality

- **Risk level**: **MEDIUM**
- **Impact scope**: Premium RAG effectiveness
- **Probability**: **MEDIUM**
- **Description**: Poor chunking splits sentences, loses context boundaries, or creates redundant chunks. This directly impacts retrieval quality.
- **Mitigation measures**:
  1. **Multiple strategies**: Fixed, recursive, semantic (sentence boundary)
  2. **Overlap**: 50-100 token overlap between chunks maintains context
  3. **Metadata preservation**: Store page number, section header with each chunk
  4. **User adjustable**: Allow power users to rechunk with different settings
  5. **A/B testing**: Test different strategies on sample document set
  6. **Visual feedback**: Show chunk boundaries in document preview
- **Monitoring metrics**:
  - Retrieval accuracy on test Q&A set
  - User rechunk rate (indicator of dissatisfaction)
  - Average chunks per document (too many = bad chunking)
- **Degradation strategy**:
  - Auto-detect poor chunking (high redundancy) and suggest rechunk
  - Add "whole document" mode for short docs (no chunking)
- **Alerting mechanism**:
  - Quarterly RAG benchmark testing
  - Flag if chunking strategy underperforms on test set

---

### 3.2 Conversation History Corruption or Loss

- **Risk level**: **LOW**
- **Impact scope**: User trust, data sovereignty promise
- **Probability**: **LOW**
- **Description**: SQLite corruption, unexpected power loss, or software bugs could lose user's conversation history. Critical for users treating device as personal archive.
- **Mitigation measures**:
  1. **WAL mode**: SQLite Write-Ahead Logging for crash safety
  2. **Auto-backup**: Daily encrypted backup to SD card (if inserted)
  3. **Export option**: One-click full export to user's device
  4. **Integrity checks**: SQLite PRAGMA integrity_check on boot
  5. **Soft delete**: Conversations archived, not deleted, for 30 days
  6. **Redundant storage**: Copy critical metadata to config partition
- **Monitoring metrics**:
  - Database corruption incidents (from integrity_check)
  - Data loss complaints
  - Backup success rate
- **Degradation strategy**:
  - If corruption detected, restore from latest backup, notify user of gap
  - Boot to safe mode with fresh DB if corruption unrecoverable
- **Alerting mechanism**:
  - Integrity check failures logged and reported (opt-in)
  - Data loss complaints escalated immediately

---

### 3.3 Embedding Model Quality for RAG

- **Risk level**: **MEDIUM**
- **Impact scope**: Premium search relevance
- **Probability**: **MEDIUM**
- **Description**: all-MiniLM-L6-v2 (384d) is fast but may miss semantic nuance for specialized domains (legal, medical). Poor embeddings = poor retrieval.
- **Mitigation measures**:
  1. **Domain-specific options**: all-MiniLM for general, legal-MiniLM for law, etc.
  2. **Hybrid search**: Keyword component catches what embeddings miss
  3. **Fine-tuning capability**: Enterprise tier allows custom embedding models
  4. **Relevance feedback**: User thumbs up/down results improves ranking
  5. **Embedding cache**: Pre-compute embeddings for popular query patterns
- **Monitoring metrics**:
  - MRR (Mean Reciprocal Rank) on test queries
  - User "not relevant" feedback rate
  - Click-through rate on search results
- **Degradation strategy**:
  - If search quality poor, increase keyword weight in hybrid search
  - Allow manual keyword override in search
- **Alerting mechanism**:
  - Benchmark test suite run monthly
  - Alert if MRR drops below 0.6

---

## 4. Interruption Risks

### 4.1 Power Loss During Critical Operations

- **Risk level**: **MEDIUM**
- **Impact scope**: Data integrity, indexing corruption
- **Probability**: **MEDIUM**
- **Description**: Sudden power loss during SQLite write, ChromaDB update, or document indexing could corrupt databases.
- **Mitigation measures**:
  1. **UPS circuit**: Small supercapacitor (5-10 seconds) for graceful shutdown
  2. **Atomic writes**: SQLite WAL mode, ChromaDB transactions
  3. **Checkpointing**: Indexing pipeline saves progress every 10 chunks
  4. **Recovery mode**: Boot scan for corruption, auto-repair if possible
  5. **Power fade detection**: Monitor voltage, trigger shutdown when low
  6. **Dual partition**: A/B system updates, fallback to last known good
- **Monitoring metrics**:
  - Corruption events after power loss
  - Recovery success rate
  - Time to recovery (if auto-repair needed)
- **Degradation strategy**:
  - If corruption unrecoverable, boot to safe mode, offer factory reset or restore
  - Preserve document files even if DB corrupted (can reindex)
- **Alerting mechanism**:
  - Boot logs scanned for corruption signatures
  - Support escalation for corruption incidents

---

### 4.2 Model Loading Failure (Corrupted GGUF)

- **Risk level**: **LOW**
- **Impact scope**: Device functionality
- **Probability**: **LOW**
- **Description**: Model file corruption (bad SD card, interrupted download) causes llama.cpp to crash on load. Device becomes non-functional.
- **Mitigation measures**:
  1. **Checksum verification**: SHA-256 check on all model files before load
  2. **Redundant storage**: Keep backup copy of default model in read-only partition
  3. **Auto-restore**: If primary model fails, copy from backup, notify user
  4. **Safe mode**: Boot with TinyLlama 1B (small, fast, always works) for diagnostics
  5. **Integrity on update**: Verify models before replacing
  6. **Network fallback**: If allowed, re-download corrupted model
- **Monitoring metrics**:
  - Model load failure rate
  - Checksum mismatch frequency
  - Recovery to backup model count
- **Degradation strategy**:
  - Safe mode with diagnostic tools (fsck, re-download, restore)
  - User can upload new model via USB/SD
- **Alerting mechanism**:
  - Boot failure logs
  - Support flag if >1% devices in safe mode

---

### 4.3 Skill Execution Sandbox Escape

- **Risk level**: **MEDIUM**
- **Impact scope**: Security, data privacy
- **Probability**: **LOW**
- **Description**: User-installed skills (Python/Node) could attempt to escape sandbox, access unauthorized data, or exfiltrate information.
- **Mitigation measures**:
  1. **Container isolation**: Docker/Podman for skill execution (Premium tier)
  2. **Capability whitelist**: Skills declare permissions (filesystem, network, etc.)
  3. **Read-only root**: Root filesystem read-only, skills get temp workspace only
  4. **Network isolation**: Skills cannot access network unless explicitly permitted
  5. **Audit logging**: All skill actions logged for review
  6. **Code signing**: Marketplace skills signed, verified before execution
  7. **Timeout**: Skills auto-killed after 30 seconds
- **Monitoring metrics**:
  - Skill permission violations
  - Timeout kills
  - Resource exhaustion attempts
  - Security audit findings
- **Degradation strategy**:
  - Kill skill, notify user, disable skill until update
  - Revoke skill from marketplace if malicious
- **Alerting mechanism**:
  - Security incident response plan
  - Automated scanning for suspicious skill behavior

---

### 4.4 WiFi/Bluetooth Interference in Dense Environments

- **Risk level**: **LOW**
- **Impact scope**: Connectivity in offices, conferences
- **Probability**: **MEDIUM**
- **Description**: 2.4GHz WiFi (CM5 default) crowded in urban environments. Bluetooth pairing may fail in high-interference areas.
- **Mitigation measures**:
  1. **5GHz support**: CM5 WiFi 6 supports 5GHz, less congested
  2. **Channel auto-select**: Scan and pick clearest channel on boot
  3. **Bluetooth LE**: Lower power, less interference than classic BT
  4. **Wired fallback**: USB-C Ethernet adapter supported
  5. **AP mode only**: Device doesn't need to connect to crowded WiFi, it creates its own
  6. **Channel display**: Show current channel in UI, allow manual switch
- **Monitoring metrics**:
  - Connection failure rate by environment type
  - Interference-related support tickets
  - Channel distribution in deployed devices
- **Degradation strategy**:
  - If 2.4GHz crowded, auto-switch to 5GHz
  - If AP mode fails, offer USB mass storage mode for manual config
- **Alerting mechanism**:
  - Connectivity telemetry (opt-in)
  - Localized issues reported to support

---

## 5. Compliance Risks

### 5.1 Privacy Claim Verification (No Telemetry Claims)

- **Risk level**: **HIGH**
- **Impact scope**: Brand trust, legal liability
- **Probability**: **LOW** (but catastrophic if wrong)
- **Description**: Marketing claims "zero telemetry," "no data leaves device." If any accidental data collection occurs (crash logs, update checks), this becomes liability.
- **Mitigation measures**:
  1. **Code audit**: Third-party audit of all network calls
  2. **Explicit opt-in**: Even "anonymous" telemetry requires explicit user consent
  3. **Air-gapped mode**: Hardware switch or deep setting for guaranteed offline
  4. **Transparency report**: Publish what's collected (only: skill install counts?)
  5. **No external DNS**: Default to mDNS only, no DNS queries that leak
  6. **Legal review**: Privacy policy vetted by counsel
- **Monitoring metrics**:
  - Network packet analysis (external audit)
  - User opt-in rates for optional telemetry
  - Privacy complaint rate
- **Degradation strategy**:
  - If telemetry discovered, immediate patch, transparency blog post, offer opt-out retroactively
- **Alerting mechanism**:
  - Pre-release network traffic audit
  - Continuous monitoring in CI

---

### 5.2 HIPAA Compliance for Healthcare Use Case (Premium/Enterprise)

- **Risk level**: **HIGH**
- **Impact scope**: Healthcare market access, legal liability
- **Probability**: **MEDIUM**
- **Description**: Healthcare users need Business Associate Agreement (BAA) compliance. Device must meet HIPAA technical safeguards (encryption, access control, audit logs).
- **Mitigation measures**:
  1. **Encryption at rest**: AES-256 for all stored PHI (patient health info)
  2. **Encryption in transit**: TLS 1.3 for any network (even local)
  3. **Access control**: Role-based access (admin, clinician, auditor)
  4. **Audit logging**: Comprehensive audit trail (who accessed what when)
  5. **Data retention**: Configurable auto-delete policies
  6. **BAA template**: Pre-drafted Business Associate Agreement
  7. **Third-party audit**: External HIPAA compliance assessment
- **Monitoring metrics**:
  - Encryption validation (pen test)
  - Audit log completeness
  - Access control violation attempts
- **Degradation strategy**:
  - If compliance gaps found, restrict healthcare marketing until resolved
  - Offer "compliance mode" that enforces strictest settings
- **Alerting mechanism**:
  - Pre-launch compliance audit
  - Annual reassessment

---

### 5.3 Open Source License Compliance

- **Risk level**: **MEDIUM**
- **Impact scope**: Legal, distribution rights
- **Probability**: **MEDIUM**
- **Description**: Product uses llama.cpp (MIT), Whisper (MIT), ChromaDB (Apache 2.0), models (various). Must comply with all licenses, including attribution requirements.
- **Mitigation measures**:
  1. **Software Bill of Materials (SBOM)**: Complete list of all components and licenses
  2. **Attribution page**: In PWA settings, show all licenses and attribution
  3. **Source code availability**: Offer source for GPL components (if any)
  4. **License review**: Legal review of all included software
  5. **Model licenses**: Verify commercial use permitted (Llama 3.1 OK, check others)
  6. **Copyright notices**: Preserve all copyright headers in shipped code
- **Monitoring metrics**:
  - License audit completion
  - Attribution completeness check
  - Community feedback on license compliance
- **Degradation strategy**:
  - If license conflict discovered, replace component or obtain commercial license
- **Alerting mechanism**:
  - Pre-release license audit
  - Quarterly dependency license check

---

### 5.4 GDPR Compliance for EU Users

- **Risk level**: **MEDIUM**
- **Impact scope**: EU market access
- **Probability**: **MEDIUM**
- **Description**: EU users have right to data portability, deletion, explanation. Device processes personal data (conversations), so GDPR applies.
- **Mitigation measures**:
  1. **Data export**: One-click full export (conversations, documents, preferences)
  2. **Right to deletion**: Secure wipe with verification
  3. **Privacy by design**: Minimal data collection, user owns all data
  4. **No EU data transfer**: Data never leaves device, so no cross-border transfer issue
  5. **DPO contact**: Designated privacy contact in EU
  6. **Privacy settings**: Granular control over what is retained
- **Monitoring metrics**:
  - Export success rate
  - Deletion verification success
  - GDPR-related complaints
- **Degradation strategy**:
  - If feature gaps, restrict EU sales until compliant
  - Offer "EU mode" with strictest defaults
- **Alerting mechanism**:
  - Pre-launch GDPR assessment
  - Regulatory monitoring

---

## 6. Risk Summary

### 6.1 High-Risk List (Immediate Attention Required)


| #   | Risk                           | Tier               | Impact              | Probability        | Owner                |
| --- | ------------------------------ | ------------------ | ------------------- | ------------------ | -------------------- |
| 1   | Model quality perception gap   | All                | User adoption       | High               | Product/Marketing    |
| 2   | Battery and thermal throttling | All                | Safety, performance | High               | Hardware/Engineering |
| 3   | RAG accuracy and hallucination | Premium            | Enterprise trust    | Medium             | AI/Research          |
| 4   | Privacy claim verification     | All                | Legal, brand        | Low (catastrophic) | Legal/Engineering    |
| 5   | HIPAA compliance               | Premium/Enterprise | Market access       | Medium             | Legal/Compliance     |


### 6.2 Medium-Risk List (Active Monitoring Required)


| #   | Risk                             | Tier    | Impact            | Probability | Mitigation Status       |
| --- | -------------------------------- | ------- | ----------------- | ----------- | ----------------------- |
| 6   | Vision understanding performance | All     | UX                | Medium      | Measures defined        |
| 7   | OCR accuracy for documents       | Premium | RAG quality       | Medium      | Testing in progress     |
| 8   | Hardware supply chain            | All     | Production        | Medium      | Dual-source strategy    |
| 9   | Voice recognition accuracy       | All     | Accessibility     | Medium      | Array mic solution      |
| 10  | Context length limitations       | All     | Conversation flow | Medium      | Summary strategy ready  |
| 11  | Vector search at scale           | Premium | RAG speed         | Medium      | HNSW indexed            |
| 12  | Document chunking quality        | Premium | RAG accuracy      | Medium      | Multi-strategy approach |
| 13  | Embedding model quality          | Premium | Search relevance  | Medium      | Hybrid search backup    |
| 14  | Power loss corruption            | All     | Data integrity    | Medium      | UPS/wal mode            |
| 15  | Skill sandbox escape             | All     | Security          | Low         | Container isolation     |
| 16  | Open source compliance           | All     | Legal             | Medium      | SBOM in progress        |
| 17  | GDPR compliance                  | All     | EU market         | Medium      | Export/deletion ready   |


### 6.3 Low-Risk List (Standard Precautions)


| #   | Risk                            | Tier | Impact             | Probability | Notes                 |
| --- | ------------------------------- | ---- | ------------------ | ----------- | --------------------- |
| 18  | PWA offline-first reliability   | All  | Zero-setup promise | Low         | Well-understood tech  |
| 19  | First token latency             | All  | Perception         | Medium      | UI feedback mitigates |
| 20  | Conversation history corruption | All  | Trust              | Low         | SQLite WAL mode       |
| 21  | Model loading failure           | All  | Functionality      | Low         | Checksum verification |
| 22  | WiFi/Bluetooth interference     | All  | Connectivity       | Medium      | 5GHz fallback         |


---

## 7. Priority Focus Areas

### Phase 1: Pre-Launch (Critical)

1. **Model quality expectation management**: Marketing messaging, benchmarks, prompt curation
2. **Thermal design validation**: Prolonged stress testing, throttling curves, user testing
3. **RAG accuracy verification**: Legal/medical test corpus, citation accuracy audit
4. **Privacy audit**: Third-party traffic analysis, telemetry verification
5. **HIPAA readiness**: Audit, documentation, BAA template

### Phase 2: Launch Monitoring (First 3 Months)

1. **Quality sentiment tracking**: NPS, review analysis, support ticket themes
2. **Performance telemetry**: TTFT, thermal, battery life in real use
3. **RAG accuracy monitoring**: Citation spot checks, user feedback
4. **Supply chain stability**: Distributor lead times, alternative vendor readiness
5. **Security monitoring**: Skill sandbox behavior, update integrity

### Phase 3: Continuous (Ongoing)

1. **Battery longevity**: Real-world cycle testing, replacement program
2. **Model updates**: Track Llama 3.3, Mistral improvements, evaluate upgrades
3. **Compliance maintenance**: Annual audits, regulatory changes
4. **Community security**: Bug bounty, white-hat program
5. **Performance optimization**: Profiling, edge case optimization

---

## 8. Risk Mitigation Timeline


| Quarter | Focus                | Key Activities                                                     |
| ------- | -------------------- | ------------------------------------------------------------------ |
| Q1      | Pre-launch hardening | Thermal design validation, RAG benchmark, privacy audit            |
| Q2      | Launch & monitor     | Quality tracking, telemetry analysis, supply chain watch           |
| Q3      | Optimization         | Performance tuning, model updates, user feedback integration       |
| Q4      | Compliance & scale   | HIPAA certification (if targeting healthcare), enterprise features |


---

## 9. Contingency Plans

### If Model Quality Complaints Exceed 15%

- Fast-track Premium tier with 7B/8B models
- Offer cloud hybrid mode to dissatisfied users
- Transparent blog post about on-device AI limitations

### If Thermal Throttling Is Severe (>30% performance loss)

- Immediate firmware update with conservative throttling
- Offer free active cooling accessory to existing users
- Redesign next revision with better thermal solution

### If RAG Citation Accuracy <90%

- Disable auto-RAG, require user confirmation to use documents
- Manual verification workflow in UI
- Delay Premium tier launch, fix in beta

### If Supply Chain Crisis (CM5 unavailable >3 months)

- Activate RK3588 port plan
- Release "bring your own Pi" kit
- Transparent communication with pre-order customers

### If Privacy/Telemetry Issue Discovered

- Immediate hotfix
- Transparency blog post
- Retroactive opt-out for all users
- External audit publication

---

## 10. Items to Confirm

1. **Budget for third-party audits**: Privacy audit, HIPAA assessment, security pentest - costs and timeline?
2. **Quality benchmark threshold**: What NPS score is acceptable? What's the "model quality disappointment" threshold for action?
3. **Thermal acceptance criteria**: What % performance degradation is acceptable at 85°C? Is active cooling mandatory or optional?
4. **RAG test corpus**: Do we have representative legal/medical documents for accuracy testing?
5. **Skill sandbox level**: Container (Docker) adds complexity - is process-level (seccomp) sufficient for launch?
6. **Update strategy**: Over-the-air (requires internet) or manual only to preserve "no telemetry" claim?
7. **Battery replacement program**: Do we offer battery replacement after 2 years? Cost?
8. **Enterprise SLA**: What uptime commitment? 99.5%? 99.9%? Requires monitoring infrastructure.
9. **Security incident response**: Who is on-call for security issues? Response time commitment?
10. **Regulatory markets**: Prioritize HIPAA (US healthcare), GDPR (EU), or others for initial certification?

---

*Report generated: April 6, 2026*
*Based on: Requirements, Technical Research, Architecture (Basic + Premium)*
*Status: Ready for executive review and mitigation planning*