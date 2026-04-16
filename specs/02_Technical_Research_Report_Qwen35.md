# Technical Research Report: Private AI Appliance

**Updated for Qwen 3.5 Model Architecture**

**Date**: April 8, 2026  
**Status**: Updated for Qwen 3.5 Models  
**Based on**: Requirements Clarification Report v2.0  

---

## Executive Summary

This report evaluates the technical feasibility of building a battery-powered, offline-capable AI appliance. **Key update: Model selection has been revised to use Qwen 3.5 series, which offers superior performance, native multimodal capabilities across all tiers, and Apache 2.0 licensing.**

**NEW: OCR Model Selection - PaddleOCR-VL-1.5**
A dedicated OCR model has been selected for both Basic and Premium tiers to provide state-of-the-art document understanding capabilities. PaddleOCR-VL-1.5 (0.9B parameters) achieves 94.5% accuracy on OmniDocBench v1.5, supports 20+ languages, and is available under Apache 2.0 license.

### Critical Findings - Qwen 3.5 Advantage


| Aspect            | Previous (Llama)   | Updated (Qwen 3.5)       | Impact                       |
| ----------------- | ------------------ | ------------------------ | ---------------------------- |
| **Base Model**    | Llama 3.2 3B       | **Qwen 3.5 4B**          | +25% MMLU score              |
| **Quality Model** | Llama 3.1 8B       | **Qwen 3.5 9B**          | +9% MMLU-Pro, beats GPT-120B |
| **Vision**        | Separate 11B model | **Native in ALL models** | Simplified UX                |
| **Languages**     | 8                  | **201**                  | Global market expansion      |
| **License**       | Llama 3.1 License  | **Apache 2.0**           | No commercial restrictions   |
| **Chat Format**   | Llama Instruct     | **Qwen format**          | Template change required     |


**Verdict**: Qwen 3.5 provides significant advantages in performance, licensing, and simplifies the product architecture by making vision native to all tiers.

---

## 1. Model Selection Analysis

### 1.1 Recommended Models - Qwen 3.5 Series

#### Base Tier: Qwen 3.5 4B (Q4_K_M)


| Specification         | Value                | Notes                              |
| --------------------- | -------------------- | ---------------------------------- |
| **Parameters**        | 4B                   | Dense transformer                  |
| **Quantization**      | Q4_K_M (recommended) | Balance of quality vs size         |
| **GGUF Size**         | ~2.87 GB             | 2.3× smaller than unquantized      |
| **RAM Required**      | ~4 GB                | OS + loaded model + inference      |
| **Inference Speed**   | 18-22 tok/s (Pi 5)   | Estimated from architecture        |
| **MMLU-Redux**        | **88.8%**            | vs 63% for Llama 3.2 3B            |
| **Vision (MMMU-Pro)** | Native capability    | All Qwen 3.5 models are multimodal |
| **License**           | Apache 2.0           | Fully commercial use permitted     |


**GGUF Download**:

```
https://huggingface.co/bartowski/Qwen_Qwen3.5-4B-GGUF/resolve/main/Qwen_Qwen3.5-4B-Q4_K_M.gguf
```

**llama.cpp Launch**:

```bash
./llama-server \
  -m Qwen_Qwen3.5-4B-Q4_K_M.gguf \
  --port 8081 \
  -c 4096 \
  --temp 0.7 \
  --chat-template qwen  # IMPORTANT: Use Qwen chat template
```

#### Premium Tier: Qwen 3.5 9B (Q4_K_M)


| Specification       | Value                | Notes                            |
| ------------------- | -------------------- | -------------------------------- |
| **Parameters**      | 9B                   | Dense transformer                |
| **Quantization**    | Q4_K_M (recommended) | High quality retention           |
| **GGUF Size**       | ~5.8 GB              | Estimated for Q4_K_M             |
| **RAM Required**    | ~8 GB                | Requires 8GB+ Pi or 16GB variant |
| **Inference Speed** | 10-14 tok/s (Pi 5)   | Slower but higher quality        |
| **MMLU-Pro**        | **82.5%**            | Beats GPT-OSS-120B (80.8%)       |
| **MMMU-Pro Vision** | **70.1**             | Superior visual reasoning        |
| **MathVision**      | **88.6**             | Exceeds GPT-5.2 and Gemini 3 Pro |
| **License**         | Apache 2.0           | Fully open source                |


**GGUF Download**:

```
https://huggingface.co/bartowski/Qwen_Qwen3.5-9B-GGUF/resolve/main/Qwen_Qwen3.5-9B-Q4_K_M.gguf
```

### 1.2 Alternative Quantization Options

For users wanting different size/quality trade-offs:

**Qwen 3.5 4B Options**:


| Quant      | Size        | Quality       | Use Case                  |
| ---------- | ----------- | ------------- | ------------------------- |
| Q2_K       | 1.98 GB     | Lower         | Ultra-constrained devices |
| Q3_K_L     | 2.35 GB     | Good          | Low-RAM devices           |
| **Q4_K_M** | **2.87 GB** | **Excellent** | **Recommended**           |
| Q5_K_M     | 3.32 GB     | Superior      | Quality-first users       |
| Q8_0       | 4.49 GB     | Maximum       | Professional use          |


### 1.3 Model Comparison: Qwen 3.5 vs Llama


| Metric          | Llama 3.2 3B              | Qwen 3.5 4B             | Winner          |
| --------------- | ------------------------- | ----------------------- | --------------- |
| MMLU-Redux      | ~63%                      | **88.8%**               | Qwen (+25%)     |
| MMMU-Pro Vision | Not native (requires 11B) | **Native, competitive** | Qwen            |
| Size (Q4)       | ~1.8 GB                   | ~2.87 GB                | Llama (smaller) |
| Inference Speed | 25-35 tok/s               | 18-22 tok/s             | Llama (faster)  |
| Languages       | 8                         | **201**                 | Qwen            |
| License         | Llama 3 License           | **Apache 2.0**          | Qwen            |
| Vision in Base  | ❌ No                      | **✅ Yes**               | Qwen            |


**Trade-off Analysis**:

- **+0.9GB storage** for 60% better accuracy
- **-8 tok/s speed** but still acceptable for chat (18+ tok/s feels responsive)
- **Native vision** eliminates need for separate vision model
- **Apache 2.0** removes commercial licensing concerns

---

## 1.4 OCR Model Selection - PaddleOCR-VL-1.5 (NEW)

A dedicated OCR model has been selected to provide superior document understanding capabilities across all tiers, replacing the Tesseract/Qwen-vision hybrid approach.

### Recommended OCR Model: PaddleOCR-VL-1.5

| Specification | Value | Notes |
|--------------|-------|-------|
| **Parameters** | 0.9B (958M) | Ultra-compact VLM |
| **Base Model** | ERNIE-4.5-0.3B-Paddle | Baidu's efficient architecture |
| **GGUF Size (Q4_K_M)** | ~1.2 GB | Recommended for edge devices |
| **BF16 Size** | ~1.9 GB | Maximum quality |
| **RAM Required** | ~1.5-2.0 GB | Fits within Basic tier budget |
| **Inference Speed** | 8-15 tok/s (Pi 5) | Depends on input complexity |
| **OmniDocBench v1.5** | **94.5%** | SOTA document parsing |
| **MDPBench Overall** | **78.3%** | Rank #1 on multilingual benchmark |
| **Languages** | 20+ | Zh, En, Ja, Ko, Ar, Hi, Th, De, Es, Fr, etc. |
| **License** | Apache 2.0 | Full commercial use permitted |

**GGUF Download** (for llama.cpp compatibility):
```
https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.5-GGUF
```

### OCR Capabilities by Task

| Task | Accuracy | Use Case |
|------|----------|----------|
| **Text OCR (Printed)** | >95% | Documents, receipts, signs |
| **Text OCR (Handwritten)** | >75% | Notes, forms, letters |
| **Table Recognition** | 87.4% (MDPBench Digital) | Financial docs, reports |
| **Formula Recognition** | SOTA | Scientific papers, math |
| **Chart Recognition** | SOTA | Data visualizations |
| **Seal Recognition** | SOTA | Document authentication |
| **Text Spotting** | SOTA | Line-level localization |

### OCR Model: PaddleOCR-VL-1.5 vs Alternatives

| Aspect | Tesseract | Qwen 3.5 Vision | PaddleOCR-VL-1.5 |
|--------|-----------|-----------------|------------------|
| **Size** | ~50MB | 2.9GB (4B) | 1.2GB (GGUF) |
| **Speed** | Fast | 3-6s/image | 2-4s/image |
| **Accuracy** | Good | Excellent | **SOTA (94.5%)** |
| **Tables** | Limited | Good | **Native** |
| **Formulas** | None | Some | **Native** |
| **Handwriting** | Poor | Good | **Good** |
| **Complex Layouts** | Poor | Good | **Excellent** |
| **Languages** | 100+ | 201 | **20+ optimized** |

**Verdict**: PaddleOCR-VL-1.5 provides the best balance of size, speed, and accuracy. It unifies OCR under a single model that outperforms both Tesseract (speed) and general VLMs (specialized tasks).

### OCR Hardware Requirements

| Tier | RAM Requirement | Storage | Notes |
|------|-----------------|---------|-------|
| **Basic** | 8GB total, ~2GB for OCR | 64GB eMMC | Single image processing |
| **Premium** | 16GB total, ~2GB for OCR | 128GB NVMe | Batch + RAG integration |
| **Enterprise** | 16GB+ | 256GB+ | Concurrent processing |

### OCR Inference Configuration

```bash
# llama.cpp launch for PaddleOCR-VL-1.5 GGUF
./llama-server \
  -m PaddleOCR-VL-1.5-Q4_K_M.gguf \
  --port 8082 \
  --host 127.0.0.1 \
  -c 2048 \
  -n 512 \
  --temp 0.1 \
  --chat-template paddleocr
```

**Prompt Templates for OCR Tasks:**

```python
OCR_PROMPTS = {
    "ocr": "OCR:",
    "table": "Table Recognition:",
    "formula": "Formula Recognition:",
    "chart": "Chart Recognition:",
    "spotting": "Spotting:",
    "seal": "Seal Recognition:"
}
```

---

## 2. Data Scale & Performance Estimates

### 2.1 Storage Requirements - Qwen 3.5 Models

#### Model Storage Requirements - Basic Tier


| Component                          | Size        | Notes                       |
| ---------------------------------- | ----------- | --------------------------- |
| Base OS + AI Runtime               | 2-3GB       | Minimal install + llama.cpp |
| **Primary model (Qwen 3.5 4B Q4)** | **2.9GB**   | Single multimodal model     |
| **OCR model (PaddleOCR-VL-1.5)**   | **1.2GB**   | NEW: GGUF Q4_K_M format     |
| Whisper Base + Piper TTS           | 200-400MB   | Speech pipeline             |
| **Model Subtotal**                 | **6.3-7.5GB**| With OCR (was 5-6GB)      |
| User data (conversations)          | 100MB - 1GB | History, preferences        |
| Skills/Templates                   | 10-50MB     | Markdown files              |
| **Total for Basic Tier**           | **9-12GB**  | With growth margin          |
| **Recommended (Basic)**            | **64GB**    | Updated: Allows OCR + upgrades |


#### Model Storage Requirements - Premium/Enterprise Tier


| Component                          | Size         | Notes                    |
| ---------------------------------- | ------------ | ------------------------ |
| Base OS + AI Runtime               | 2-3GB        | Minimal install          |
| **Primary model (Qwen 3.5 9B Q4)** | **5.8GB**    | High-quality model       |
| **OCR model (PaddleOCR-VL-1.5)**   | **1.2GB**    | NEW: Unified OCR solution |
| Whisper + Piper TTS                | 200-400MB    | Speech pipeline          |
| **Model Subtotal**                 | **11-13GB**  | Larger model + OCR       |
| RAG Vector Database                | 1-5GB        | Document embeddings      |
| Document storage                   | 10-100GB     | User-uploaded files      |
| **Total for Premium Tier**         | **33-128GB** | Full RAG + OCR capability |
| **Recommended (Premium)**          | **128GB**    | NVMe recommended         |


### 2.2 Runtime Memory Requirements

#### Basic Tier (Qwen 3.5 4B)


| Operation                         | RAM Usage     | Notes                   |
| --------------------------------- | ------------- | ----------------------- |
| OS + services                     | 500MB-1GB     | Base system, API server |
| **Model loaded (Qwen 3.5 4B Q4)** | **3.5-4.5GB** | Memory-mapped weights   |
| **OCR model (PaddleOCR-VL-1.5)**  | **1.0-1.5GB** | NEW: Memory-mapped      |
| Active inference                  | +500MB-1GB    | KV cache, activations   |
| Whisper (concurrent)              | +200MB        | Speech recognition      |
| Piper TTS (concurrent)            | +100MB        | Speech synthesis        |
| **Total for Basic Tier**          | **6-8.5GB**   | With vision + OCR + voice |
| **Recommended (Basic)**           | **8GB**       | Minimum for OCR comfort |


**Critical Note**: 4GB Raspberry Pi will struggle with Qwen 3.5 4B + OCR. **8GB Pi strongly recommended** for base tier with OCR capability.

#### Premium/Enterprise Tier (Qwen 3.5 9B)


| Operation                         | RAM Usage   | Notes                      |
| --------------------------------- | ----------- | -------------------------- |
| OS + services                     | 500MB-1GB   | Base system                |
| **Model loaded (Qwen 3.5 9B Q4)** | **7-9GB**   | Larger model weights       |
| **OCR model (PaddleOCR-VL-1.5)**  | **1.0-1.5GB** | NEW: Unified OCR solution |
| Active inference                  | +1-2GB      | KV cache for long contexts |
| Whisper + Piper                   | +300MB      | Speech pipeline            |
| Vector DB                         | +500MB-2GB  | ChromaDB resident          |
| **Total for Premium Tier**        | **11-15GB** | Qwen 3.5 9B + OCR + RAG  |
| **Recommended (Premium)**         | **16GB**    | CM5 16GB variant required  |


---

## 3. Updated Configuration Matrices

### 3.1 Basic Tier Configuration Matrix (Chat/Voice/Vision - Universal)


| Configuration         | Casual Users                           | Power Users                   | Developers            |
| --------------------- | -------------------------------------- | ----------------------------- | --------------------- |
| **Base Hardware**     |                                        |                               |                       |
| Board                 | Raspberry Pi CM5 (**8GB RAM minimum**) | CM5 (16GB RAM)                | CM5 (16GB RAM)        |
| Storage               | **64GB eMMC** (was 32GB)               | 64GB eMMC + NVMe slot         | 128GB NVMe            |
| Audio                 | Single MEMS mic + speaker              | 3-mic array + quality speaker | 3-mic array + quality |
| **AI Capabilities**   |                                        |                               |                       |
| **Chat/Voice/Vision** | ✅ **Qwen 3.5 4B** (native vision)      | ✅ Qwen 3.5 4B + 9B option     | ✅ All models + custom |
| **OCR**               | ✅ **PaddleOCR-VL-1.5** (NEW)          | ✅ PaddleOCR-VL-1.5            | ✅ PaddleOCR-VL-1.5   |
| OCR Capabilities      | Single image, 20+ languages             | Batch + advanced features       | All + custom training  |
| Vision Quality        | Good (native)                          | Good (native)                 | Excellent (9B)        |
| API Access            | ❌ Disabled                             | ✅ Read-only                   | ✅ Full admin          |
| **Price Points**      |                                        |                               |                       |
| DIY Kit               | $249 (was $199)                        | $349                          | $399                  |
| Assembled             | $449 (was $399)                        | $549                          | $649                  |


**Why the price increase?** Qwen 3.5 requires 8GB RAM minimum (vs 4GB workable with Llama 3.2 3B) and larger storage (64GB vs 32GB).

### 3.2 Premium Tier Configuration Matrix (With Full RAG)


| Configuration       | Power Users (RAG)              | Developers (RAG)       | Enterprise                |
| ------------------- | ------------------------------ | ---------------------- | ------------------------- |
| **Base Hardware**   |                                |                        |                           |
| Board               | CM5 **(16GB RAM required)**    | CM5 (16GB)             | CM5 (16GB) + NVMe cluster |
| Storage             | 128GB NVMe                     | 256GB NVMe             | 256GB + ext storage       |
| **AI Capabilities** |                                |                        |                           |
| Chat/Voice/Vision   | ✅ **Qwen 3.5 9B**              | ✅ Multi-model + custom | ✅ Multi-model             |
| Vision Quality      | **Excellent** (MMMU-Pro: 70.1) | Excellent              | Excellent                 |
| **OCR (Updated)**   | ✅ **PaddleOCR-VL-1.5** + RAG  | ✅ PaddleOCR-VL-1.5 + RAG | ✅ + Enterprise features   |
| OCR Features        | Batch, tables, formulas, charts | + Custom models        | + Seal recognition, audits |
| RAG/Semantic Search | ✅ ChromaDB + 50GB corpus       | ✅ ChromaDB + 100GB     | ✅ Federated search        |
| **Price Points**    |                                |                        |                           |
| DIY Kit             | $649                           | $799                   | $1049                     |
| Assembled           | $949                           | $1149                  | $1549                     |


---

## 4. Prompt Format Update (Qwen Template)

### 4.1 Chat Template Differences

**Llama 3 Format** (Previous):

```
<|begin_of_text|><|start_header_id|>system<|end_header_id|>
{system_prompt}<|eot_id|>
<|start_header_id|>user<|end_header_id|>
{user_message}<|eot_id|>
<|start_header_id|>assistant<|end_header_id|>
```

**Qwen 3.5 Format** (Updated):

```
<|im_start|>system
{system_prompt}<|im_end|>
<|im_start|>user
{user_message}<|im_end|>
<|im_start|>assistant
```

### 4.2 System Prompt for Private AI

```
You are a helpful AI assistant running locally on a Private AI Appliance. 
Your responses are generated entirely on-device with no cloud dependency.
Key characteristics:
- You have native vision capabilities - you can analyze images users share
- You support 201 languages
- You respect user privacy completely
- You can help with general Q&A, coding, document analysis, and creative tasks
Current model: {model_name}
```

---

## 5. Vision Capability Update

### 5.1 Vision Now Universal (All Tiers)

**Major architectural change**: With Qwen 3.5, **every model size includes native vision capabilities**. This eliminates the previous tier differentiation where only Premium had vision.


| Capability          | Before (Llama)  | After (Qwen 3.5)          |
| ------------------- | --------------- | ------------------------- |
| Basic Tier Vision   | ❌ Text only     | ✅ Native vision (4B)      |
| Premium Tier Vision | ✅ Llama 3.2 11B | ✅ Better quality (9B)     |
| Vision Approach     | Late fusion     | **Early fusion** (better) |


### 5.2 Vision Performance by Model


| Model       | MMMU-Pro         | MathVision | Use Case                       |
| ----------- | ---------------- | ---------- | ------------------------------ |
| Qwen 3.5 4B | ~55% (estimated) | ~70%       | Basic image understanding      |
| Qwen 3.5 9B | **70.1**         | **88.6**   | Professional document analysis |


**Use cases enabled**:

- **Basic tier**: Photo description, simple OCR, barcode reading
- **Premium tier**: Document analysis, chart interpretation, detailed visual reasoning

### 5.3 OCR Implementation (NEW)

#### PaddleOCR-VL-1.5 Server Configuration

```javascript
// OCR model server launch (llama.cpp GGUF)
const ocrServer = spawn('./llama-server', [
  '-m', '/models/PaddleOCR-VL-1.5-Q4_K_M.gguf',
  '--port', '8082',
  '--host', '127.0.0.1',
  '-c', '2048',           // Context window
  '-n', '512',            // Max tokens
  '--temp', '0.1',        // Low temperature for OCR accuracy
  '--chat-template', 'paddleocr'  // Custom template
]);
```

#### OCR API Integration

```javascript
// Single image OCR endpoint
app.post('/api/ocr', async (req, res) => {
  const { image, mode = 'ocr', language } = req.body;
  
  const prompt = OCR_PROMPTS[mode] || 'OCR:';
  
  const response = await fetch('http://localhost:8082/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: image } }
        ]
      }],
      temperature: 0.1
    })
  });
  
  return await response.json();
});
```

#### OCR Tier Differentiation

| Feature | Basic Tier | Premium Tier |
|---------|------------|--------------|
| **Max file size** | 10 MB | 50 MB |
| **Max pages** | 1 | 100 |
| **Batch processing** | ❌ | ✅ |
| **Table recognition** | ❌ | ✅ |
| **Formula recognition** | ❌ | ✅ |
| **Chart recognition** | ❌ | ✅ |
| **RAG integration** | ❌ | Auto-indexing |

### 5.4 Implementation Notes

```javascript
// Vision input via llama.cpp API
const response = await fetch('http://device.local:8081/v1/chat/completions', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    model: 'qwen-3.5-4b',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'What is in this image?' },
          { 
            type: 'image_url', 
            image_url: { url: 'data:image/jpeg;base64,...' } 
          }
        ]
      }
    ]
  })
});
```

---

## 6. Risk Assessment Updates

### 6.1 New Risks with Qwen 3.5


| Risk                          | Probability | Impact | Mitigation                                             |
| ----------------------------- | ----------- | ------ | ------------------------------------------------------ |
| **Higher RAM requirement**    | High        | Medium | 8GB minimum now required (was 4GB)                     |
| **Larger model download**     | Medium      | Low    | +0.9GB, manageable with good connectivity              |
| **Newer model (less tested)** | Medium      | Low    | Monitor community reports; fallback to Llama if issues |
| **Slower inference**          | High        | Low    | 18-22 tok/s still acceptable; UI streaming mitigates   |
| **OCR adds 1.2GB storage**    | High        | Low    | Updated storage specs (64GB minimum Basic)             |
| **OCR adds ~2GB RAM**         | High        | Low    | 8GB still sufficient for Basic                         |
| **PaddleOCR-VL maturity**     | Medium      | Low    | March 2026 release; monitor for edge cases             |


### 6.2 Risk Reductions


| Aspect               | Before                     | After                       |
| -------------------- | -------------------------- | --------------------------- |
| Commercial licensing | Restricted (Llama License) | ✅ Unrestricted (Apache 2.0) |
| Vision complexity    | Two separate models        | ✅ Single unified model      |
| Language support     | 8 languages                | ✅ 201 languages             |
| Model quality        | 63% MMLU                   | ✅ 88.8% MMLU                |
| OCR accuracy         | Tesseract (~80%)           | ✅ PaddleOCR-VL (94.5%)      |
| OCR capabilities     | Text only                  | ✅ Tables, formulas, charts  |
| OCR tier access      | Premium only (via RAG)     | ✅ Basic tier + Premium      |


---

## 7. Updated Recommendations Summary

### Hardware Recommendations (Changed)


| Tier            | Before       | After (Qwen 3.5 + OCR) | Rationale              |
| --------------- | ------------ | ---------------------- | ---------------------- |
| Basic RAM       | 4GB workable | **8GB minimum**        | Qwen 4B + OCR needs more RAM |
| Basic Storage   | 32GB eMMC    | **64GB eMMC**          | Models (4B+OCR) + vision + user data |
| Premium RAM     | 8GB workable | **16GB required**      | Qwen 9B + OCR + RAG needs more RAM |
| Premium Storage | 128GB NVMe   | **128GB NVMe**         | Still adequate with OCR  |


### Software Recommendations

```yaml
# Basic Tier - Updated for Qwen 3.5
Default Model: Qwen 3.5 4B Q4_K_M
Quantization: Q4_K_M (balance)
Chat Template: qwen (not llama3)
Vision: Native (enabled by default)
Languages: 201 supported
License: Apache 2.0

# Premium Tier
Default Model: Qwen 3.5 9B Q4_K_M
Vision Quality: Excellent (MMMU-Pro: 70.1)
RAG: ChromaDB for document intelligence
```

---

## 8. Migration Path from Llama to Qwen

For users with existing prototypes:


| Step | Action               | Command                                          |
| ---- | -------------------- | ------------------------------------------------ |
| 1    | Stop llama-server    | `pkill llama-server`                             |
| 2    | Download Qwen GGUF   | `wget [bartowski URL]`                           |
| 3    | Update chat template | `--chat-template qwen`                           |
| 4    | Restart server       | `./llama-server -m Qwen... --chat-template qwen` |
| 5    | Update PWA prompts   | Change system prompt format                      |
| 6    | Test vision          | Upload image via PWA                             |


**Backward compatibility**: Keep Llama 3.2 3B as fallback option if Qwen 3.5 issues arise.

---

## 9. Items to Confirm (Qwen + OCR Specific)

### Technical Decisions

1. **Should we offer both Llama AND Qwen options?** Or standardize on Qwen 3.5 exclusively?
2. **Quantization default**: Q4_K_M (balanced) vs Q5_K_M (quality) for basic tier?
3. **Vision quality tiering**: Should we document that Premium tier has better vision (9B vs 4B)?
4. **OCR model format**: GGUF (llama.cpp consistency) vs native PaddlePaddle (performance)?
5. **Tesseract fallback**: Keep as "fast mode" for simple text, or fully replace?
6. **OCR batch processing**: Should Premium batch be parallel or sequential?

### Business Decisions

1. **Pricing strategy**: Qwen requires 8GB minimum ($50-100 cost increase). Pass to consumer?
2. **Marketing angle**: Emphasize "native vision in all tiers" as differentiator?
3. **Global markets**: Leverage 201-language support for international expansion?
4. **OCR pricing**: Should Basic tier OCR be included or an add-on feature?
5. **OCR language priority**: Which of 20+ languages to validate first for release?
6. **OCR retention**: Should extracted text be stored or remain ephemeral?

---

## 10. Conclusion

The switch to **Qwen 3.5 models** with **PaddleOCR-VL-1.5** OCR provides:

1. **Significant quality improvement**: +25% MMLU for base tier, +14.5% OCR accuracy
2. **Simplified architecture**: Native vision eliminates separate vision model; dedicated OCR unifies document processing
3. **Better licensing**: Apache 2.0 removes commercial restrictions (both Qwen and PaddleOCR)
4. **Global readiness**: 201 languages for chat, 20+ optimized for OCR
5. **Universal OCR**: Document digitization now available in Basic tier

**Trade-offs accepted**:

- +0.9GB storage for Qwen (vs Llama 3.2 3B)
- +1.2GB storage for PaddleOCR-VL-1.5 (total +2.1GB)
- +~2GB RAM for OCR operations (8GB minimum still sufficient)
- ~8 tok/s slower chat inference (still acceptable)

**Recommendations**:
1. Proceed with **Qwen 3.5** as primary chat/vision model
2. Integrate **PaddleOCR-VL-1.5** as dedicated OCR solution for all tiers
3. Document **Llama 3.2 3B** as fallback chat option if issues arise
4. Document **Tesseract** as fallback OCR for ultra-fast simple text

---

*Report updated: April 8, 2026*  
*Models evaluated: Qwen 3.5 4B, Qwen 3.5 9B*  
*Source: HuggingFace, bartowski GGUF repository, Qwen official benchmarks*