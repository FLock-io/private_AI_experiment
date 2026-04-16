# Quality Assurance Strategy

## Executive Summary

This Quality Assurance Strategy ensures the **Private AI Appliance** meets production standards across **Basic Tier** (chat/voice/vision/OCR) and **Premium/Enterprise Tier** (with full RAG + advanced OCR). The strategy emphasizes automated testing for AI model validation, OCR accuracy validation, memory-constrained embedded hardware, and data privacy compliance. Testing covers unit, integration, performance, and end-to-end scenarios with particular focus on thermal management, battery safety, and RAG accuracy for the Premium tier.

---

## 1. Data Validation Strategy

### 1.1 Data Format Validation

#### 1.1.1 API Request/Response Validation

**Validation Rules**:

- All API requests must conform to OpenAI-compatible schema
- Request fields: `model` (string, from allowed list), `messages` (array of role/content objects), `temperature` (float 0.0-2.0), `stream` (boolean)
- Response fields: `id` (UUID v4), `choices` (array), `usage` (object with token counts)
- WebSocket frames must be valid JSON with required `type` field

**Validation Methods**:

```python
# Pydantic models for API validation
from pydantic import BaseModel, Field, validator
from typing import List, Literal, Optional
from uuid import UUID

class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant", "tool"]
    content: str = Field(..., max_length=100000)  # 100KB max message
    name: Optional[str] = Field(None, max_length=64)
    
    @validator('content')
    def validate_content(cls, v):
        if len(v.encode('utf-8')) > 100000:
            raise ValueError("Content exceeds 100KB limit")
        return v

class ChatCompletionRequest(BaseModel):
    model: str = Field(..., min_length=1, max_length=64)
    messages: List[ChatMessage] = Field(..., min_items=1, max_items=100)
    temperature: float = Field(default=0.7, ge=0.0, le=2.0)
    max_tokens: Optional[int] = Field(None, ge=1, le=8192)
    stream: bool = False
    
    @validator('model')
    def validate_model_exists(cls, v):
        allowed_models = get_available_models()  # From ModelManager
        if v not in allowed_models:
            raise ValueError(f"Model '{v}' not available. Available: {allowed_models}")
        return v

class UsageStats(BaseModel):
    prompt_tokens: int = Field(..., ge=0)
    completion_tokens: int = Field(..., ge=0)
    total_tokens: int = Field(..., ge=0)

class ChatCompletionResponse(BaseModel):
    id: UUID
    object: Literal["chat.completion", "chat.completion.chunk"]
    created: int  # Unix timestamp
    model: str
    choices: List[dict]
    usage: Optional[UsageStats] = None
```

**Validation Pipeline**:

1. **Request ingestion**: FastAPI/Pydantic automatic validation
2. **Business logic validation**: Check model loaded, permissions valid
3. **Response serialization**: Pydantic ensures output conforms to schema
4. **WebSocket validation**: JSON Schema validation for frame structure

#### 1.1.2 Document Upload Validation (Premium Tier)

**Validation Rules**:

- File size: 1 byte to 50MB (configurable via `max_file_size_mb`)
- MIME type: Must be in allowed list (PDF, DOCX, TXT, MD, PNG, JPG, TIFF)
- Filename: Max 255 characters, alphanumeric + common safe characters only
- Path traversal prevention: Filename sanitized, no `../` sequences
- Virus scan: Optional ClamAV scan for enterprise tier

**Validation Methods**:

```python
from pathlib import Path
import magic  # python-magic for MIME detection

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
    "text/markdown",
    "image/png",
    "image/jpeg",
    "image/tiff",
}

class DocumentUploadValidator:
    def validate(self, file_data: bytes, filename: str) -> ValidationResult:
        # 1. Filename validation
        if len(filename) > 255:
            return ValidationResult(False, "Filename exceeds 255 characters")
        
        # 2. Path traversal check
        safe_filename = Path(filename).name
        if safe_filename != filename or ".." in filename:
            return ValidationResult(False, "Invalid filename")
        
        # 3. Size validation
        file_size = len(file_data)
        if file_size > 50 * 1024 * 1024:  # 50MB
            return ValidationResult(False, "File exceeds 50MB limit")
        if file_size == 0:
            return ValidationResult(False, "File is empty")
        
        # 4. MIME type validation (magic number detection)
        detected_mime = magic.from_buffer(file_data, mime=True)
        if detected_mime not in ALLOWED_MIME_TYPES:
            return ValidationResult(
                False, 
                f"File type '{detected_mime}' not supported"
            )
        
        # 5. Extension to MIME consistency check
        extension = Path(filename).suffix.lower()
        expected_mimes = self._get_mimes_for_extension(extension)
        if detected_mime not in expected_mimes:
            return ValidationResult(
                False,
                f"Extension '{extension}' doesn't match detected type '{detected_mime}'"
            )
        
        return ValidationResult(True)
```

#### 1.1.3 OCR Validation (All Tiers)

**Validation Rules**:

- **Supported formats**: PNG, JPG, JPEG, WEBP (Basic and Premium tiers)
- **File size limits**: 10MB Basic, 50MB Premium, 100MB Enterprise (configurable via `max_image_size_mb`)
- **OCR text output validation**: Extracted text must be valid UTF-8, minimum 1 character
- **Confidence score thresholds**: >75% for Basic tier, >80% for Premium/Enterprise tier
- **Language detection validation**: Support for 20+ languages with automatic detection
- **Image quality checks**: Minimum resolution 100x100 pixels, maximum 8192x8192 pixels
- **Content safety**: Scanned text passes content moderation before processing

**Validation Methods**:

```python
from pathlib import Path
import magic
from typing import Optional

ALLOWED_IMAGE_TYPES = {
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
}

# File size limits by tier (in bytes)
TIER_SIZE_LIMITS = {
    "basic": 10 * 1024 * 1024,      # 10MB
    "premium": 50 * 1024 * 1024,     # 50MB
    "enterprise": 100 * 1024 * 1024, # 100MB
}

# Confidence thresholds by tier
TIER_CONFIDENCE_THRESHOLDS = {
    "basic": 0.75,      # 75%
    "premium": 0.80,    # 80%
    "enterprise": 0.80, # 80%
}

class OCRValidator:
    def validate(self, 
                 image_data: bytes, 
                 filename: str,
                 tier: str = "basic") -> ValidationResult:
        # 1. Filename validation
        if len(filename) > 255:
            return ValidationResult(False, "Filename exceeds 255 characters")
        
        # 2. Path traversal check
        safe_filename = Path(filename).name
        if safe_filename != filename or ".." in filename:
            return ValidationResult(False, "Invalid filename")
        
        # 3. File size validation based on tier
        file_size = len(image_data)
        max_size = TIER_SIZE_LIMITS.get(tier, TIER_SIZE_LIMITS["basic"])
        if file_size > max_size:
            return ValidationResult(
                False, 
                f"File exceeds {max_size // (1024*1024)}MB limit for {tier} tier"
            )
        if file_size == 0:
            return ValidationResult(False, "File is empty")
        
        # 4. MIME type validation
        detected_mime = magic.from_buffer(image_data, mime=True)
        if detected_mime not in ALLOWED_IMAGE_TYPES:
            return ValidationResult(
                False, 
                f"Image type '{detected_mime}' not supported. "
                f"Allowed: PNG, JPG, JPEG, WEBP"
            )
        
        # 5. Extension to MIME consistency check
        extension = Path(filename).suffix.lower()
        expected_mimes = self._get_mimes_for_extension(extension)
        if detected_mime not in expected_mimes:
            return ValidationResult(
                False,
                f"Extension '{extension}' doesn't match detected type '{detected_mime}'"
            )
        
        return ValidationResult(True)
    
    def validate_ocr_output(self, 
                           ocr_result: dict, 
                           tier: str = "basic") -> ValidationResult:
        """Validate OCR output meets tier requirements."""
        # 1. Check confidence threshold
        confidence = ocr_result.get("confidence", 0.0)
        threshold = TIER_CONFIDENCE_THRESHOLDS.get(
            tier, TIER_CONFIDENCE_THRESHOLDS["basic"]
        )
        if confidence < threshold:
            return ValidationResult(
                False,
                f"OCR confidence {confidence:.1%} below {tier} tier threshold "
                f"({threshold:.0%})"
            )
        
        # 2. Validate extracted text
        text = ocr_result.get("text", "").strip()
        if not text:
            return ValidationResult(False, "No text extracted from image")
        
        # 3. UTF-8 validation
        try:
            text.encode('utf-8')
        except UnicodeEncodeError:
            return ValidationResult(False, "Extracted text contains invalid UTF-8")
        
        # 4. Validate language detection if available
        languages = ocr_result.get("languages", [])
        if languages and len(languages) > 0:
            # Ensure detected languages are in supported list
            supported = self._get_supported_languages()
            for lang in languages:
                if lang not in supported:
                    return ValidationResult(
                        False,
                        f"Detected language '{lang}' not in supported languages"
                    )
        
        return ValidationResult(True)
    
    def _get_mimes_for_extension(self, extension: str) -> set:
        """Map file extensions to expected MIME types."""
        mapping = {
            ".png": {"image/png"},
            ".jpg": {"image/jpeg"},
            ".jpeg": {"image/jpeg"},
            ".webp": {"image/webp"},
        }
        return mapping.get(extension, set())
    
    def _get_supported_languages(self) -> set:
        """Return set of supported language codes (ISO 639-1)."""
        return {
            "en", "es", "fr", "de", "it", "pt", "nl", "pl", "ru", "ja",
            "ko", "zh", "ar", "hi", "th", "vi", "tr", "sv", "da", "no",
            "fi", "cs", "hu", "ro", "el", "he", "id", "ms", "uk", "bg",
        }
```

#### 1.1.4 Conversation Data Validation

**Validation Rules**:

- Conversation title: Max 200 characters, no control characters (0x00-0x1F except tab/newline)
- Message content: Max 100KB per message, valid UTF-8
- Timestamp: Must be valid ISO 8601, not in future
- Role: Must be one of `system`, `user`, `assistant`, `tool`
- Tool calls: Must be valid JSON, required fields present

**Validation Methods**:

```python
import re
from datetime import datetime

class ConversationValidator:
    CONTROL_CHARS = re.compile(r'[\x00-\x08\x0b-\x0c\x0e-\x1f\x7f]')
    
    def validate_title(self, title: str) -> ValidationResult:
        if len(title) > 200:
            return ValidationResult(False, "Title exceeds 200 characters")
        if self.CONTROL_CHARS.search(title):
            return ValidationResult(False, "Title contains invalid control characters")
        return ValidationResult(True)
    
    def validate_message(self, message: dict) -> ValidationResult:
        # Content validation
        content = message.get('content', '')
        if not isinstance(content, str):
            return ValidationResult(False, "Content must be string")
        if len(content.encode('utf-8')) > 100000:
            return ValidationResult(False, "Content exceeds 100KB")
        
        # Role validation
        role = message.get('role')
        if role not in ('system', 'user', 'assistant', 'tool'):
            return ValidationResult(False, f"Invalid role: {role}")
        
        # Timestamp validation
        timestamp = message.get('timestamp')
        if timestamp:
            try:
                ts = datetime.fromisoformat(timestamp.replace('Z', '+00:00'))
                if ts > datetime.now() + timedelta(minutes=1):
                    return ValidationResult(False, "Timestamp is in future")
            except ValueError:
                return ValidationResult(False, "Invalid timestamp format")
        
        return ValidationResult(True)
```

#### 1.1.4 Configuration Data Validation

**Validation Rules**:

- YAML syntax: Valid YAML 1.2, no duplicate keys
- Required fields: `ai.default_model`, `api.host`, `api.port`
- Data types: Port must be int 1-65535, temperature float 0.0-2.0
- Model references: Referenced models must exist in `/models/` directory
- File paths: Paths must be absolute or relative to `/data/`, must be writable

**Validation Methods**:

```python
import yaml
from cerberus import Validator

CONFIG_SCHEMA = {
    'ai': {
        'type': 'dict',
        'schema': {
            'default_model': {'type': 'string', 'required': True},
            'temperature_default': {'type': 'float', 'min': 0.0, 'max': 2.0, 'default': 0.7},
            'max_context_length': {'type': 'integer', 'min': 512, 'max': 32768, 'default': 8192},
            'available_models': {
                'type': 'list',
                'schema': {
                    'type': 'dict',
                    'schema': {
                        'id': {'type': 'string', 'required': True},
                        'path': {'type': 'string', 'required': True},
                        'capabilities': {'type': 'list', 'schema': {'type': 'string'}}
                    }
                }
            }
        }
    },
    'api': {
        'type': 'dict',
        'schema': {
            'host': {'type': 'string', 'required': True, 'default': '0.0.0.0'},
            'port': {'type': 'integer', 'min': 1, 'max': 65535, 'required': True, 'default': 8080},
            'max_request_size_mb': {'type': 'integer', 'min': 1, 'max': 500, 'default': 50}
        }
    },
    'rag': {
        'type': 'dict',
        'schema': {
            'enabled': {'type': 'boolean', 'default': False},
            'default_top_k': {'type': 'integer', 'min': 1, 'max': 50, 'default': 5},
            'max_context_tokens': {'type': 'integer', 'min': 256, 'max': 8192, 'default': 2000}
        }
    }
}

class ConfigurationValidator:
    def __init__(self):
        self.validator = Validator(CONFIG_SCHEMA, allow_unknown=True)
    
    def validate(self, config_path: Path) -> ValidationResult:
        try:
            with open(config_path) as f:
                config = yaml.safe_load(f)
        except yaml.YAMLError as e:
            return ValidationResult(False, f"Invalid YAML: {e}")
        
        if not self.validator.validate(config):
            return ValidationResult(
                False,
                f"Configuration validation failed: {self.validator.errors}"
            )
        
        # Custom validations
        result = self._validate_model_paths(config)
        if not result.valid:
            return result
        
        result = self._validate_file_permissions(config)
        if not result.valid:
            return result
        
        return ValidationResult(True)
    
    def _validate_model_paths(self, config: dict) -> ValidationResult:
        models = config.get('ai', {}).get('available_models', [])
        for model in models:
            model_path = Path(model['path'])
            if not model_path.exists():
                return ValidationResult(
                    False,
                    f"Model file not found: {model_path}"
                )
            if not model_path.suffix == '.gguf':
                return ValidationResult(
                    False,
                    f"Model must be GGUF format: {model_path}"
                )
        return ValidationResult(True)
```

### 1.2 Data Integrity Checks

#### 1.2.1 SQLite Database Integrity

**Checklist Items**:

- Database file is not corrupted (can open and read schema)
- All tables exist with correct columns and types
- Foreign key constraints are valid (no orphaned records)
- Indexes exist and are valid
- No duplicate primary keys
- Auto-increment sequences are consistent

**Check Methods**:

```python
import sqlite3

class DatabaseIntegrityChecker:
    def check_integrity(self, db_path: Path) -> IntegrityReport:
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # 1. PRAGMA integrity_check
        cursor.execute("PRAGMA integrity_check")
        result = cursor.fetchone()
        if result[0] != "ok":
            return IntegrityReport(False, f"PRAGMA integrity_check failed: {result[0]}")
        
        # 2. Foreign key check
        cursor.execute("PRAGMA foreign_key_check")
        fk_violations = cursor.fetchall()
        if fk_violations:
            return IntegrityReport(
                False,
                f"Foreign key violations: {len(fk_violations)}"
            )
        
        # 3. Schema verification
        expected_tables = {
            'conversations', 'messages', 'preferences', 
            'documents', 'knowledge_bases'  # Premium
        }
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
        actual_tables = {row[0] for row in cursor.fetchall()}
        
        missing = expected_tables - actual_tables
        if missing:
            return IntegrityReport(False, f"Missing tables: {missing}")
        
        # 4. Row count sanity check (not empty, not suspiciously large)
        for table in expected_tables:
            if table not in actual_tables:
                continue
            cursor.execute(f"SELECT COUNT(*) FROM {table}")
            count = cursor.fetchone()[0]
            if count > 10_000_000:  # Suspicious
                return IntegrityReport(
                    False,
                    f"Table {table} has suspiciously many rows: {count}"
                )
        
        conn.close()
        return IntegrityReport(True)
    
    def check_and_repair_wal(self, db_path: Path) -> RepairResult:
        """Check and clean up WAL (Write-Ahead Log) files."""
        wal_path = db_path.with_suffix('.db-wal')
        shm_path = db_path.with_suffix('.db-shm')
        
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Checkpoint WAL to main database
        cursor.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        result = cursor.fetchone()
        # result: (busy, log, checkpointed)
        
        if result[0] != 0:
            return RepairResult(
                False,
                f"WAL checkpoint failed, database busy: {result}"
            )
        
        conn.close()
        return RepairResult(True)
```

#### 1.2.2 ChromaDB Vector Database Integrity (Premium)

**Checklist Items**:

- ChromaDB persistent directory is accessible and writable
- Collection `document_chunks` exists with correct metadata
- Embedding dimensions consistent (384 for all-MiniLM-L6-v2)
- All chunks have valid embedding vectors (no NaN/null)
- Document IDs in ChromaDB match SQLite `documents` table
- No orphaned chunks (document deleted but chunks remain)

**Check Methods**:

```python
import chromadb
import numpy as np

class ChromaIntegrityChecker:
    def __init__(self, persist_path: Path):
        self.client = chromadb.PersistentClient(path=str(persist_path))
    
    def check_integrity(self) -> IntegrityReport:
        # 1. Collection exists
        try:
            collection = self.client.get_collection("document_chunks")
        except Exception as e:
            return IntegrityReport(False, f"Collection not found: {e}")
        
        # 2. Count sanity check
        count = collection.count()
        if count > 1_000_000:  # Suspicious for edge device
            return IntegrityReport(
                False,
                f"Suspicious chunk count: {count}"
            )
        
        # 3. Sample validation
        if count > 0:
            sample = collection.get(limit=10)
            for i, embedding in enumerate(sample['embeddings']):
                if embedding is None or np.isnan(embedding).any():
                    return IntegrityReport(
                        False,
                        f"Invalid embedding at index {i}"
                    )
                if len(embedding) != 384:
                    return IntegrityReport(
                        False,
                        f"Wrong embedding dimension: {len(embedding)} != 384"
                    )
        
        return IntegrityReport(True)
    
    def check_consistency_with_sqlite(self, db_path: Path) -> IntegrityReport:
        """Verify ChromaDB chunks match SQLite document records."""
        import sqlite3
        
        conn = sqlite3.connect(db_path)
        cursor = conn.cursor()
        
        # Get indexed documents from SQLite
        cursor.execute(
            "SELECT id, total_chunks FROM documents WHERE index_status = 'indexed'"
        )
        sqlite_docs = {row[0]: row[1] for row in cursor.fetchall()}
        
        conn.close()
        
        # Get all chunks from ChromaDB
        collection = self.client.get_collection("document_chunks")
        all_chunks = collection.get()
        
        # Group chunks by document_id
        chroma_chunk_counts = {}
        for metadata in all_chunks['metadatas']:
            doc_id = metadata.get('document_id')
            chroma_chunk_counts[doc_id] = chroma_chunk_counts.get(doc_id, 0) + 1
        
        # Compare counts
        for doc_id, expected_count in sqlite_docs.items():
            actual_count = chroma_chunk_counts.get(doc_id, 0)
            if actual_count != expected_count:
                return IntegrityReport(
                    False,
                    f"Chunk count mismatch for {doc_id}: "
                    f"SQLite={expected_count}, ChromaDB={actual_count}"
                )
        
        return IntegrityReport(True)
```

#### 1.2.3 Model File Integrity

**Checklist Items**:

- GGUF file exists and is readable
- File size matches expected (not truncated)
- GGUF magic number present (valid GGUF format)
- SHA-256 checksum matches catalog (if catalog available)
- Can be loaded by llama.cpp without errors

**Check Methods**:

```python
import hashlib
from pathlib import Path

class ModelIntegrityChecker:
    GGUF_MAGIC = b'GGUF'
    
    def check_integrity(self, model_path: Path, expected_hash: Optional[str] = None) -> IntegrityReport:
        # 1. File exists and readable
        if not model_path.exists():
            return IntegrityReport(False, f"Model file not found: {model_path}")
        
        if not model_path.is_file():
            return IntegrityReport(False, f"Path is not a file: {model_path}")
        
        # 2. File size sanity check (not empty, not impossibly large)
        size = model_path.stat().st_size
        if size == 0:
            return IntegrityReport(False, "Model file is empty")
        if size > 50 * 1024 * 1024 * 1024:  # 50GB
            return IntegrityReport(False, "Model file suspiciously large")
        
        # 3. GGUF magic number check
        with open(model_path, 'rb') as f:
            magic = f.read(4)
            if magic != self.GGUF_MAGIC:
                return IntegrityReport(
                    False,
                    f"Invalid GGUF magic number: {magic.hex()}"
                )
        
        # 4. SHA-256 checksum (if available)
        if expected_hash:
            actual_hash = self._calculate_sha256(model_path)
            if actual_hash != expected_hash:
                return IntegrityReport(
                    False,
                    f"Checksum mismatch: expected {expected_hash[:16]}..., got {actual_hash[:16]}..."
                )
        
        # 5. llama.cpp load test (optional, slow)
        # This would attempt to load the model to verify it's not corrupted
        
        return IntegrityReport(True)
    
    def _calculate_sha256(self, file_path: Path) -> str:
        sha256 = hashlib.sha256()
        with open(file_path, 'rb') as f:
            for chunk in iter(lambda: f.read(8192), b''):
                sha256.update(chunk)
        return sha256.hexdigest()
```

### 1.3 Handling Anomalous Data

#### 1.3.1 Anomaly Types and Detection

**Anomaly Type 1: Sudden Token Rate Drop**

- **Detection**: Token generation rate drops below 50% of baseline for >30 seconds
- **Indicators**: Thermal throttling, memory pressure, model corruption
- **Automated Detection**:

```python
class TokenRateAnomalyDetector:
    def __init__(self, baseline_tok_per_sec: float = 25.0):
        self.baseline = baseline_tok_per_sec
        self.threshold = 0.5  # 50% of baseline
        self.window_size = 30  # seconds
    
    def detect(self, recent_rates: List[float]) -> AnomalyResult:
        if len(recent_rates) < 10:
            return AnomalyResult(False)
        
        avg_rate = sum(recent_rates) / len(recent_rates)
        if avg_rate < self.baseline * self.threshold:
            return AnomalyResult(
                True,
                f"Token rate anomaly: {avg_rate:.1f} < {self.baseline * self.threshold:.1f} tok/s",
                severity="high" if avg_rate < 5 else "medium"
            )
        return AnomalyResult(False)
```

**Anomaly Type 2: Memory Pressure**

- **Detection**: Available RAM drops below 10% for >60 seconds
- **Indicators**: Memory leak, model not unloaded, indexing backlog
- **Automated Detection**:

```python
import psutil

class MemoryPressureDetector:
    def __init__(self, warning_threshold: float = 0.15, critical_threshold: float = 0.10):
        self.warning_threshold = warning_threshold  # 15%
        self.critical_threshold = critical_threshold  # 10%
    
    def check(self) -> PressureStatus:
        mem = psutil.virtual_memory()
        available_percent = mem.available / mem.total
        
        if available_percent < self.critical_threshold:
            return PressureStatus(
                level="critical",
                available_mb=mem.available / 1024 / 1024,
                action_required=True,
                suggested_action="unload_inactive_models"
            )
        elif available_percent < self.warning_threshold:
            return PressureStatus(
                level="warning",
                available_mb=mem.available / 1024 / 1024,
                action_required=False
            )
        return PressureStatus(level="normal")
```

**Anomaly Type 3: Temperature Spike**

- **Detection**: CPU temperature exceeds 80°C
- **Indicators**: Cooling failure, sustained heavy load, thermal paste degradation
- **Automated Detection**:

```python
class TemperatureAnomalyDetector:
    def __init__(self, warning_temp: float = 75.0, critical_temp: float = 80.0):
        self.warning_temp = warning_temp
        self.critical_temp = critical_temp
    
    def check(self, current_temp: float) -> ThermalStatus:
        if current_temp >= self.critical_temp:
            return ThermalStatus(
                level="critical",
                action="throttle_immediately",
                message=f"Critical temperature: {current_temp}°C"
            )
        elif current_temp >= self.warning_temp:
            return ThermalStatus(
                level="warning",
                action="reduce_batch_size",
                message=f"High temperature: {current_temp}°C"
            )
        return ThermalStatus(level="normal")
```

**Anomaly Type 4: Database Connection Leaks**

- **Detection**: Open SQLite connections >20 for >5 minutes
- **Indicators**: Code not closing connections, connection pool bug
- **Automated Detection**:

```python
import sqlite3

class ConnectionLeakDetector:
    def check_leaks(self, db_path: Path) -> LeakReport:
        # Query SQLite for active connections
        # Note: This is approximate, SQLite doesn't expose this directly
        # In practice, track in application layer
        pass
```

**Anomaly Type 5: ChromaDB Query Latency Spike (Premium)**

- **Detection**: Vector search latency >1 second for >10% of queries
- **Indicators**: Index degradation, too many chunks, hardware issue
- **Automated Detection**:

```python
class ChromaLatencyAnomalyDetector:
    def __init__(self, baseline_ms: float = 200, threshold_multiplier: float = 5.0):
        self.threshold_ms = baseline_ms * threshold_multiplier  # 1000ms
    
    def detect(self, recent_latencies: List[float]) -> AnomalyResult:
        if not recent_latencies:
            return AnomalyResult(False)
        
        p95 = sorted(recent_latencies)[int(len(recent_latencies) * 0.95)]
        if p95 > self.threshold_ms:
            return AnomalyResult(
                True,
                f"ChromaDB latency spike: p95={p95:.0f}ms > {self.threshold_ms:.0f}ms",
                severity="high",
                suggested_action="optimize_index"
            )
        return AnomalyResult(False)
```

#### 1.3.2 Handling Strategies

**Strategy 1: Graceful Degradation**

```python
class GracefulDegradationManager:
    def handle_token_rate_anomaly(self):
        """Reduce quality to maintain responsiveness."""
        # Reduce KV cache size
        # Reduce batch size
        # Switch to smaller model if available
        pass
    
    def handle_memory_pressure(self):
        """Free memory while maintaining core functionality."""
        # Unload secondary models
        # Clear inference cache
        # Cancel background indexing jobs
        # Reduce conversation history kept in memory
        pass
    
    def handle_temperature_critical(self):
        """Protect hardware at all costs."""
        # Immediately stop inference
        # Notify user via LED pattern
        # Enter low-power mode
        # Resume when temperature <70°C
        pass
```

**Strategy 2: Automatic Recovery**

```python
class AutoRecoveryManager:
    def attempt_recovery(self, anomaly: AnomalyResult) -> RecoveryResult:
        if anomaly.type == "token_rate_drop":
            # Try: restart model loading
            # Try: clear cache and reload
            # Fallback: switch to smaller model
            pass
        
        elif anomaly.type == "memory_pressure":
            # Force garbage collection
            # Unload all non-essential models
            # Reclaim ChromaDB cache
            pass
        
        elif anomaly.type == "database_corruption":
            # Attempt WAL checkpoint
            # Attempt SQLite REINDEX
            # Fallback: restore from backup
            pass
        
        return RecoveryResult(success=False, fallback_action="notify_user")
```

**Strategy 3: User Notification**

```python
class UserNotificationManager:
    def notify_anomaly(self, anomaly: AnomalyResult):
        notification = {
            "type": anomaly.severity,
            "title": self._get_title(anomaly),
            "message": anomaly.message,
            "action": self._get_suggested_action(anomaly),
            "timestamp": datetime.now().isoformat()
        }
        
        # Send to PWA via WebSocket
        # Log to system logs
        # Update LED status
        pass
```

---

## 2. Monitoring and Alerting Strategy

### 2.1 Monitoring Metrics

#### 2.1.1 Functional Metrics


| Metric                                       | Description                                   | Collection Method           | Storage                  |
| -------------------------------------------- | --------------------------------------------- | --------------------------- | ------------------------ |
| **API Request Rate**                         | Requests per minute to `/v1/chat/completions` | FastAPI middleware counter  | SQLite (5-min aggregate) |
| **Request Success Rate**                     | % of requests completing without error        | Exception tracking          | SQLite (5-min)           |
| **Active Conversations**                     | Number of open conversation sessions          | Session tracking            | SQLite (real-time)       |
| **Model Load Success Rate**                  | % of model loads completing                   | ModelManager events         | SQLite (hourly)          |
| **Voice Recognition Accuracy**               | Word Error Rate (WER) on test phrases         | Whisper output vs. expected | SQLite (daily aggregate) |
| **Document Indexing Success Rate** (Premium) | % of documents successfully indexed           | Indexing pipeline events    | SQLite (hourly)          |
| **RAG Citation Accuracy** (Premium)          | % of citations matching source                | Spot-check sampling         | SQLite (weekly audit)    |


**Collection Implementation**:

```python
class MetricsCollector:
    def __init__(self, db_path: Path):
        self.db = sqlite3.connect(db_path)
        self._ensure_tables()
    
    def record_api_request(self, endpoint: str, status_code: int, duration_ms: int):
        cursor = self.db.cursor()
        cursor.execute(
            """INSERT INTO api_metrics 
               (timestamp, endpoint, status_code, duration_ms, window) 
               VALUES (?, ?, ?, ?, ?)""",
            (datetime.now(), endpoint, status_code, duration_ms, 
             self._get_time_window())
        )
        self.db.commit()
    
    def record_model_event(self, model_id: str, event: str, success: bool):
        cursor = self.db.cursor()
        cursor.execute(
            """INSERT INTO model_metrics 
               (timestamp, model_id, event, success)
               VALUES (?, ?, ?, ?)""",
            (datetime.now(), model_id, event, success)
        )
        self.db.commit()
    
    def get_aggregated_metrics(self, metric_type: str, 
                               window: str = "5min",
                               hours: int = 24) -> List[MetricAggregate]:
        """Get aggregated metrics for dashboard display."""
        pass
```

#### 2.1.2 Performance Metrics


| Metric                               | Target          | Warning      | Critical    | Collection             |
| ------------------------------------ | --------------- | ------------ | ----------- | ---------------------- |
| **Time to First Token (TTFT)**       | <1s             | >2s          | >5s         | Inference timing       |
| **Token Generation Rate**            | 25-35 tok/s     | <15 tok/s    | <5 tok/s    | llama.cpp callbacks    |
| **Vision Analysis Latency**          | 5-10s           | >15s         | >30s        | Vision pipeline timing |
| **Voice STT Latency**                | <500ms          | >1s          | >3s         | Whisper timing         |
| **RAG Search Latency** (Premium)     | <200ms          | >500ms       | >1s         | ChromaDB timing        |
| **Document Indexing Rate** (Premium) | 10-50 pages/min | <5 pages/min | <1 page/min | OCR pipeline           |
| **Cold Boot to Ready**               | <30s            | >45s         | >60s        | Boot timing            |
| **Wake from Sleep**                  | <3s             | >5s          | >10s        | Resume timing          |


**Collection Implementation**:

```python
import time
from contextlib import contextmanager
from typing import Generator

class PerformanceMonitor:
    @contextmanager
    def measure(self, operation: str) -> Generator[None, None, None]:
        start = time.time()
        try:
            yield
        finally:
            elapsed = (time.time() - start) * 1000  # ms
            self._record(operation, elapsed)
    
    def _record(self, operation: str, duration_ms: float):
        cursor = self.db.cursor()
        cursor.execute(
            """INSERT INTO performance_metrics 
               (timestamp, operation, duration_ms)
               VALUES (?, ?, ?)""",
            (datetime.now(), operation, duration_ms)
        )
        self.db.commit()

# Usage
monitor = PerformanceMonitor()

with monitor.measure("chat_completion"):
    response = model.generate(request)

with monitor.measure("rag_search"):
    results = chroma.search(query)
```

#### 2.1.3 Resource Metrics


| Metric                 | Target | Warning            | Critical         | Collection       |
| ---------------------- | ------ | ------------------ | ---------------- | ---------------- |
| **CPU Utilization**    | 60-80% | >90% sustained     | >95%             | psutil           |
| **Memory Available**   | >20%   | <15%               | <10%             | psutil           |
| **CPU Temperature**    | <70°C  | >75°C              | >80°C            | Hardware sensors |
| **Battery Level**      | >20%   | <15%               | <10%             | Power management |
| **Storage Available**  | >10GB  | <5GB               | <1GB             | df/shutil        |
| **Swap Usage**         | <500MB | >1GB               | >2GB             | psutil           |
| **Network Throughput** | N/A    | >100Mbps sustained | Connection drops | ifconfig         |


**Collection Implementation**:

```python
import psutil
import subprocess

class ResourceMonitor:
    def sample(self) -> ResourceSnapshot:
        cpu_percent = psutil.cpu_percent(interval=1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/data')
        
        # Temperature (Raspberry Pi specific)
        temp = self._get_cpu_temperature()
        
        # Battery (if available)
        battery = self._get_battery_status()
        
        return ResourceSnapshot(
            timestamp=datetime.now(),
            cpu_percent=cpu_percent,
            memory_available_percent=memory.available / memory.total * 100,
            memory_available_mb=memory.available / 1024 / 1024,
            disk_available_gb=disk.free / 1024 / 1024 / 1024,
            cpu_temperature_c=temp,
            battery_percent=battery.percent if battery else None,
            battery_charging=battery.power_plugged if battery else None
        )
    
    def _get_cpu_temperature(self) -> Optional[float]:
        """Get CPU temperature on Raspberry Pi."""
        try:
            with open('/sys/class/thermal/thermal_zone0/temp') as f:
                temp_millidegrees = int(f.read())
                return temp_millidegrees / 1000.0
        except:
            return None
    
    def _get_battery_status(self) -> Optional[BatteryStatus]:
        """Get battery status if battery interface available."""
        try:
            battery = psutil.sensors_battery()
            if battery:
                return BatteryStatus(
                    percent=battery.percent,
                    power_plugged=battery.power_plugged
                )
        except:
            pass
        return None
```

#### 2.1.4 Business Metrics (Opt-in Telemetry)


| Metric                             | Description                               | Privacy Consideration       |
| ---------------------------------- | ----------------------------------------- | --------------------------- |
| **Daily Active Users**             | Unique devices active per day             | Anonymized, no PII          |
| **Feature Usage**                  | Voice vs. text, RAG usage, model switches | Aggregate only, no content  |
| **Error Rate by Feature**          | Which features have most errors           | Category only, no details   |
| **Model Performance Satisfaction** | User ratings on responses                 | Voluntary explicit feedback |
| **Battery Life Real-world**        | Actual usage time before charge           | Anonymized, aggregate       |


**Privacy-First Collection**:

```python
class PrivacyPreservingTelemetry:
    """Collect only anonymized, aggregate metrics."""
    
    def collect_daily_stats(self) -> dict:
        # Only if user opted in
        if not self.user_consented():
            return None
        
        return {
            "device_hash": self.anonymized_device_id(),  # One-way hash
            "date": datetime.now().date().isoformat(),
            "total_requests": self.request_count_today(),
            "feature_usage": {
                "voice_queries": self.voice_count_today(),
                "text_queries": self.text_count_today(),
                "rag_queries": self.rag_count_today(),
            },
            "error_count": self.error_count_today(),
            "average_session_minutes": self.avg_session_time(),
            # NO: conversation content, document content, queries, user identity
        }
    
    def anonymized_device_id(self) -> str:
        """Create consistent but anonymous device identifier."""
        import hashlib
        # Hash MAC address + salt, keep only first 16 chars
        mac = self.get_mac_address()
        salt = "fixed_salt_for_consistency"
        return hashlib.sha256(f"{mac}{salt}".encode()).hexdigest()[:16]
```

### 2.2 Alerting Mechanism

#### 2.2.1 Alert Levels

**Level 1: INFO**

- No immediate action required
- Logged for trend analysis
- Examples: Daily metrics summary, successful model load

**Level 2: WARNING**

- Attention may be needed
- Monitor for escalation
- Examples: Memory >15%, temperature >75°C, API errors >5%

**Level 3: CRITICAL**

- Immediate action required
- Automatic mitigation attempted
- User notification sent
- Examples: Memory <10%, temperature >80°C, database corruption

**Level 4: EMERGENCY**

- System integrity at risk
- Automatic protective shutdown may occur
- All stakeholders notified
- Examples: Temperature >85°C, battery critical, security breach

#### 2.2.2 Alert Methods

**Method 1: LED Status Patterns**

```python
class LEDAlertManager:
    PATTERNS = {
        "normal": "solid_green",
        "warning": "pulse_yellow",
        "critical": "blink_fast_red",
        "emergency": "rapid_blink_red_white",
        "indexing": "pulse_blue",
        "processing": "blink_fast_white"
    }
    
    def set_alert(self, level: str):
        pattern = self.PATTERNS.get(level, "solid_green")
        self.hardware.set_led_pattern(pattern)
```

**Method 2: PWA Notification**

```python
class PWAAlertManager:
    async def send_alert(self, websocket: WebSocket, alert: Alert):
        await websocket.send_json({
            "type": "system_alert",
            "level": alert.level,
            "title": alert.title,
            "message": alert.message,
            "timestamp": alert.timestamp.isoformat(),
            "actions": alert.suggested_actions
        })
```

**Method 3: System Log**

```python
import logging
import json

class StructuredLogger:
    def __init__(self):
        self.logger = logging.getLogger("privateai")
    
    def alert(self, level: str, alert_type: str, message: str, 
              context: dict = None):
        log_entry = {
            "timestamp": datetime.now().isoformat(),
            "level": level,
            "type": alert_type,
            "message": message,
            "context": context or {}
        }
        
        if level == "CRITICAL":
            self.logger.critical(json.dumps(log_entry))
        elif level == "WARNING":
            self.logger.warning(json.dumps(log_entry))
        else:
            self.logger.info(json.dumps(log_entry))
```

**Method 4: External Webhook (Enterprise Tier)**

```python
class WebhookAlertManager:
    async def send_enterprise_alert(self, alert: Alert):
        """Send to SIEM or monitoring system."""
        if not self.webhook_configured:
            return
        
        payload = {
            "device_id": self.anonymized_device_id(),
            "timestamp": alert.timestamp.isoformat(),
            "severity": alert.level,
            "category": alert.category,
            "message": alert.message,
            "metrics": alert.related_metrics
        }
        
        async with aiohttp.ClientSession() as session:
            await session.post(
                self.webhook_url,
                json=payload,
                headers={"Authorization": f"Bearer {self.api_key}"}
            )
```

#### 2.2.3 Alert Thresholds


| Metric                         | Warning Threshold    | Critical Threshold | Emergency Threshold | Handling Method                                                                     |
| ------------------------------ | -------------------- | ------------------ | ------------------- | ----------------------------------------------------------------------------------- |
| **Memory Available**           | <15% (<1.2GB on 8GB) | <10% (<800MB)      | <5% (<400MB)        | Warning: Alert; Critical: Unload models; Emergency: Kill processes                  |
| **CPU Temperature**            | >75°C                | >80°C              | >85°C               | Warning: Reduce batch size; Critical: Throttle; Emergency: Shutdown                 |
| **Battery Level**              | <15%                 | <10%               | <5%                 | Warning: Alert; Critical: Hibernate; Emergency: Emergency shutdown                  |
| **API Error Rate**             | >5% errors/5min      | >10% errors/5min   | >20% errors/5min    | Warning: Log; Critical: Alert + diagnostics; Emergency: Restart service             |
| **Token Rate**                 | <15 tok/s for >2min  | <5 tok/s for >2min | 0 tok/s for >30s    | Warning: Alert; Critical: Reload model; Emergency: Restart device                   |
| **Database Integrity Check**   | N/A                  | Integrity failure  | Corruption detected | Critical: Repair attempt; Emergency: Restore from backup                            |
| **Disk Available**             | <5GB                 | <1GB               | <100MB              | Warning: Alert; Critical: Auto-archive old conversations; Emergency: Read-only mode |
| **ChromaDB Latency** (Premium) | >500ms p95           | >1s p95            | >5s p95             | Warning: Optimize index; Critical: Rebuild index; Emergency: Disable RAG            |


---

## 3. Memory Management Strategy

### 3.1 Memory Usage Estimation

#### 3.1.1 Basic Tier Memory Budget (4-8GB Systems)


| Component                           | Typical | Peak    | Notes                           |
| ----------------------------------- | ------- | ------- | ------------------------------- |
| **OS + Services**                   | 400MB   | 600MB   | Alpine Linux minimal            |
| **Python/FastAPI Runtime**          | 150MB   | 250MB   | API server, depends on load     |
| **SQLite + Chores**                 | 50MB    | 100MB   | Database operations             |
| **Primary Model (Llama 3.2 3B Q4)** | 3,500MB | 3,800MB | Mmap'd, shared across processes |
| **Model KV Cache (8K context)**     | 500MB   | 1,000MB | Grows with conversation length  |
| **Whisper STT Model**               | 150MB   | 200MB   | Loaded on demand                |
| **Piper TTS Model**                 | 100MB   | 150MB   | Loaded on demand                |
| **Conversation History (50 turns)** | 50MB    | 200MB   | Stored, not all in RAM          |
| **PWA Server + Assets**             | 20MB    | 50MB    | Static file serving             |
| **Skills/MCP (3 basic)**            | 30MB    | 50MB    | Python subprocesses             |
| **Working Buffer**                  | 100MB   | 300MB   | Temporary allocations           |
| **Free/Headroom**                   | 500MB+  | 200MB   | Available for spikes            |
| **Total Target**                    | ~6.0GB  | ~7.5GB  | For 8GB system                  |


**Calculation for 4GB System (Minimal Configuration)**:

- Primary Model: 3.2B Q4 → 1.8GB (Llama 3.2 1B or quantized smaller)
- No secondary models
- Shorter context: 4K instead of 8K → 250MB cache
- No TTS preloaded
- Total: ~3.2GB, leaving 800MB headroom on 4GB

#### 3.1.2 Premium Tier Memory Budget (16GB Systems)


| Component                           | Typical  | Peak    | Notes                       |
| ----------------------------------- | -------- | ------- | --------------------------- |
| **OS + Services**                   | 500MB    | 700MB   | More services running       |
| **API Runtime**                     | 200MB    | 350MB   | Higher load                 |
| **SQLite + ChromaDB Client**        | 100MB    | 200MB   | Vector DB operations        |
| **Primary Model (Llama 3.2 3B)**    | 3,500MB  | 3,800MB | Base model                  |
| **Secondary Model (Mistral 7B Q4)** | 0        | 4,500MB | Loaded on demand            |
| **KV Cache (16K context)**          | 500MB    | 2,000MB | Larger contexts             |
| **Whisper + Piper**                 | 250MB    | 400MB   | Voice active                |
| **ChromaDB Vector Cache**           | 500MB    | 1,500MB | Frequently accessed vectors |
| **Indexing Pipeline (OCR)**         | 0        | 500MB   | During document processing  |
| **Document Processing Buffer**      | 100MB    | 300MB   | PDF/image loading           |
| **Conversation + Documents**        | 100MB    | 500MB   | Metadata, previews          |
| **Skills (8-12 active)**            | 100MB    | 300MB   | More complex skills         |
| **Working Buffer**                  | 300MB    | 800MB   | RAG context assembly        |
| **Free/Headroom**                   | 2,000MB+ | 500MB   | Available for spikes        |
| **Total Target**                    | ~8.0GB   | ~14.5GB | For 16GB system             |


### 3.2 Memory Management Strategy

#### 3.2.1 Lazy Loading and Unloading

```python
class LazyModelLoader:
    """Load models only when needed, unload when memory pressure."""
    
    def __init__(self, max_loaded_models: int = 2):
        self.loaded_models: Dict[str, LoadedModel] = {}
        self.max_loaded = max_loaded_models
        self.access_times: Dict[str, datetime] = {}
    
    async def get_model(self, model_id: str) -> LoadedModel:
        if model_id in self.loaded_models:
            self.access_times[model_id] = datetime.now()
            return self.loaded_models[model_id]
        
        # Need to load
        if len(self.loaded_models) >= self.max_loaded:
            # Unload LRU
            await self._unload_lru_model()
        
        # Load requested model
        model = await self._load_model(model_id)
        self.loaded_models[model_id] = model
        self.access_times[model_id] = datetime.now()
        return model
    
    async def _unload_lru_model(self):
        """Unload least recently used model."""
        if not self.access_times:
            return
        
        lru_id = min(self.access_times, key=self.access_times.get)
        model = self.loaded_models.pop(lru_id)
        await model.unload()
        del self.access_times[lru_id]
    
    async def handle_memory_pressure(self):
        """Emergency unload all but primary model."""
        primary = "llama-3.2-3b"  # Never unload primary
        
        for model_id in list(self.loaded_models.keys()):
            if model_id != primary:
                model = self.loaded_models.pop(model_id)
                await model.unload()
                del self.access_times[model_id]
```

#### 3.2.2 Streaming and Chunking

```python
class StreamingMemoryManager:
    """Process data in chunks to limit memory usage."""
    
    async def process_large_document(self, file_path: Path, 
                                     chunk_size: int = 1024*1024):
        """Process document in 1MB chunks, not all at once."""
        with open(file_path, 'rb') as f:
            while True:
                chunk = f.read(chunk_size)
                if not chunk:
                    break
                
                # Process chunk
                await self.process_chunk(chunk)
                
                # Explicit cleanup
                del chunk
                gc.collect()
    
    async def stream_embedding_generation(self, chunks: List[str]):
        """Generate embeddings in batches, not all at once."""
        batch_size = 32  # ChromaDB optimal batch size
        
        for i in range(0, len(chunks), batch_size):
            batch = chunks[i:i+batch_size]
            embeddings = await self.generate_embeddings_batch(batch)
            
            # Store immediately, don't accumulate
            await self.store_embeddings(embeddings)
            
            # Cleanup
            del batch, embeddings
            gc.collect()
```

#### 3.2.3 Memory Mapping for Large Files

```python
class MemoryMappedStorage:
    """Use mmap for large files to avoid loading into RAM."""
    
    def __init__(self):
        self.mapped_files: Dict[Path, mmap.mmap] = {}
    
    def map_model(self, model_path: Path) -> mmap.mmap:
        """Memory-map GGUF model file."""
        if model_path in self.mapped_files:
            return self.mapped_files[model_path]
        
        with open(model_path, 'rb') as f:
            mm = mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ)
            self.mapped_files[model_path] = mm
            return mm
    
    def unmap_model(self, model_path: Path):
        """Unmap when no longer needed."""
        if model_path in self.mapped_files:
            self.mapped_files[model_path].close()
            del self.mapped_files[model_path]
```

### 3.3 Memory Thresholds and Degradation


| Threshold     | Memory Available      | Triggered Action                                                                  | Performance Impact            |
| ------------- | --------------------- | --------------------------------------------------------------------------------- | ----------------------------- |
| **Normal**    | >20% (>3.2GB on 16GB) | Full functionality                                                                | None                          |
| **Warning**   | 15-20% (2.4-3.2GB)    | Log alert, clear caches                                                           | Minimal                       |
| **Elevated**  | 10-15% (1.6-2.4GB)    | Unload secondary models, pause background indexing                                | Moderate (no 7B model)        |
| **Critical**  | 5-10% (0.8-1.6GB)     | Unload all models except primary, cancel all indexing, reduce KV cache            | Significant (shorter context) |
| **Emergency** | <5% (<0.8GB)          | Kill non-essential processes, emergency conversation save, notify user to restart | Severe (prepare for shutdown) |


**Implementation**:

```python
class MemoryThresholdManager:
    def __init__(self):
        self.thresholds = {
            "warning": 0.20,
            "elevated": 0.15,
            "critical": 0.10,
            "emergency": 0.05
        }
        self.current_level = "normal"
    
    async def check_and_respond(self):
        mem = psutil.virtual_memory()
        available_ratio = mem.available / mem.total
        
        new_level = self._get_level(available_ratio)
        
        if new_level != self.current_level:
            await self._apply_degradation(new_level)
            self.current_level = new_level
    
    async def _apply_degradation(self, level: str):
        actions = {
            "warning": self._action_warning,
            "elevated": self._action_elevated,
            "critical": self._action_critical,
            "emergency": self._action_emergency
        }
        
        action = actions.get(level)
        if action:
            await action()
    
    async def _action_elevated(self):
        # Unload secondary models
        await model_manager.unload_secondary_models()
        # Pause background indexing
        await indexing_queue.pause()
        # Clear ChromaDB cache
        chroma_client.clear_cache()
        # Alert user
        alert_manager.send_alert("Memory usage elevated. Large models temporarily unavailable.")
    
    async def _action_critical(self):
        # Aggressive unloading
        await model_manager.unload_all_except_primary()
        # Cancel all indexing jobs
        await indexing_queue.cancel_all()
        # Reduce KV cache
        await model_manager.reduce_context_size(4096)
        # Save all conversations
        await conversation_manager.emergency_save()
        # Alert
        alert_manager.send_alert("Critical memory pressure. Performance reduced. Please restart device soon.")
    
    async def _action_emergency(self):
        # Kill non-essential processes
        await process_manager.kill_non_essential()
        # Emergency save
        await data_layer.emergency_checkpoint()
        # Prepare for safe shutdown
        alert_manager.send_alert("Emergency memory state. Device will hibernate to prevent data loss.")
        await power_manager.initiate_hibernate()
```

---

## 4. Testing Strategy

### 4.1 Unit Testing

#### 4.1.1 Core Component Unit Tests

**Test Framework**: pytest with fixtures and mocks

```python
# tests/unit/test_model_manager.py
import pytest
from unittest.mock import Mock, patch, MagicMock

class TestModelManager:
    @pytest.fixture
    def model_manager(self):
        config = ModelConfig(models_path=Path("/models"))
        return ModelManager(config)
    
    def test_load_valid_model(self, model_manager):
        """Test loading a valid GGUF model."""
        with patch('llama_cpp.Llama') as mock_llama:
            mock_instance = MagicMock()
            mock_llama.return_value = mock_instance
            
            result = model_manager.load_model("llama-3.2-3b")
            
            assert result.success is True
            assert result.model_id == "llama-3.2-3b"
            mock_llama.assert_called_once()
    
    def test_load_invalid_model(self, model_manager):
        """Test handling of non-existent model."""
        result = model_manager.load_model("nonexistent-model")
        
        assert result.success is False
        assert "not found" in result.error_message.lower()
    
    def test_unload_model(self, model_manager):
        """Test model unloading."""
        # First load
        with patch('llama_cpp.Llama'):
            model_manager.load_model("llama-3.2-3b")
        
        # Then unload
        result = model_manager.unload_model("llama-3.2-3b")
        
        assert result is True
        assert "llama-3.2-3b" not in model_manager.loaded_models
    
    def test_concurrent_load_restriction(self, model_manager):
        """Test that only one model loads at a time."""
        # Attempt to load while already loading
        model_manager._loading = True
        
        result = model_manager.load_model("llama-3.2-3b")
        
        assert result.success is False
        assert "already loading" in result.error_message.lower()

# tests/unit/test_data_layer.py
class TestDataLayer:
    @pytest.fixture
    def db(self, tmp_path):
        db_path = tmp_path / "test.db"
        return DataLayer(db_path)
    
    def test_create_conversation(self, db):
        """Test conversation creation."""
        conv = db.create_conversation(
            metadata=ConversationMeta(title="Test Chat", model_id="llama-3.2-3b")
        )
        
        assert conv.id is not None
        assert conv.title == "Test Chat"
        assert conv.model_id == "llama-3.2-3b"
    
    def test_add_message(self, db):
        """Test adding messages to conversation."""
        conv = db.create_conversation(metadata=ConversationMeta())
        
        msg = db.add_message(
            conversation_id=conv.id,
            message=Message(role="user", content="Hello")
        )
        
        assert msg.id is not None
        assert msg.role == "user"
        assert msg.content == "Hello"
    
    def test_message_content_too_long(self, db):
        """Test validation of oversized messages."""
        conv = db.create_conversation(metadata=ConversationMeta())
        
        with pytest.raises(ValueError):
            db.add_message(
                conversation_id=conv.id,
                message=Message(role="user", content="x" * 200000)  # Too big
            )
    
    def test_sqlite_integrity_check(self, db):
        """Test database integrity verification."""
        result = db.integrity_check()
        
        assert result.valid is True
```

**Coverage Requirements**:

- Core business logic: **≥90% coverage**
- API endpoints: **≥85% coverage**
- Data layer: **≥85% coverage**
- Skills system: **≥80% coverage**
- Hardware abstraction: **≥70% coverage** (hardware-dependent)

#### 4.1.2 Mock Strategy for Hardware

```python
# tests/mocks/hardware_mock.py
class MockHardwareController:
    """Mock hardware for testing without physical device."""
    
    def __init__(self):
        self.led_state = {}
        self.button_state = ButtonState.IDLE
        self.temperature = 45.0
        self.battery_level = 75
    
    def set_led_status(self, led, pattern, duration_ms=None):
        self.led_state[led] = pattern
    
    def read_button_state(self):
        return self.button_state
    
    def get_battery_status(self):
        return BatteryStatus(
            level=self.battery_level,
            charging=False,
            estimated_minutes=180
        )
    
    def simulate_button_press(self):
        self.button_state = ButtonState.PRESSED
    
    def simulate_temperature_spike(self, temp: float):
        self.temperature = temp

# In tests
@pytest.fixture
def mock_hardware():
    return MockHardwareController()

def test_power_management(mock_hardware):
    pm = PowerManager(hardware=mock_hardware)
    
    # Simulate high temperature
    mock_hardware.simulate_temperature_spike(85.0)
    
    # Power manager should throttle
    response = pm.check_thermal_status()
    
    assert response.action == "throttle"
```

### 4.2 Integration Testing

#### 4.2.1 API Integration Tests

```python
# tests/integration/test_api.py
import pytest
from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

class TestChatAPI:
    @pytest.fixture(autouse=True)
    def setup_model(self):
        # Ensure test model is available
        with patch('model_manager.load_model') as mock_load:
            mock_load.return_value = Mock(success=True)
            yield
    
    def test_chat_completion_basic(self):
        """Test basic chat completion endpoint."""
        response = client.post(
            "/v1/chat/completions",
            json={
                "model": "llama-3.2-3b",
                "messages": [{"role": "user", "content": "Hello"}],
                "temperature": 0.7,
                "stream": False
            }
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "choices" in data
        assert data["object"] == "chat.completion"
    
    def test_chat_completion_streaming(self):
        """Test streaming chat completion."""
        response = client.post(
            "/v1/chat/completions",
            json={
                "model": "llama-3.2-3b",
                "messages": [{"role": "user", "content": "Hi"}],
                "stream": True
            }
        )
        
        assert response.status_code == 200
        # Verify SSE format
        content_type = response.headers.get("content-type", "")
        assert "text/event-stream" in content_type or "application/json" in content_type
    
    def test_invalid_model(self):
        """Test error handling for invalid model."""
        response = client.post(
            "/v1/chat/completions",
            json={
                "model": "nonexistent-model",
                "messages": [{"role": "user", "content": "Hello"}]
            }
        )
        
        assert response.status_code == 400
        assert "model" in response.json()["detail"].lower()
    
    def test_oversized_message(self):
        """Test validation of oversized message."""
        response = client.post(
            "/v1/chat/completions",
            json={
                "model": "llama-3.2-3b",
                "messages": [{"role": "user", "content": "x" * 200000}]
            }
        )
        
        assert response.status_code == 422  # Validation error

class TestDocumentAPI:
    """Premium tier document management tests."""
    
    def test_file_upload(self, tmp_path):
        """Test document upload endpoint."""
        # Create test PDF
        test_file = tmp_path / "test.pdf"
        test_file.write_bytes(b"%PDF-1.4 fake pdf content")
        
        with open(test_file, "rb") as f:
            response = client.post(
                "/v1/files",
                files={"file": ("test.pdf", f, "application/pdf")},
                data={"title": "Test Document", "auto_index": "false"}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert data["filename"] == "test.pdf"
        assert data["status"] in ["uploaded", "indexing"]
    
    def test_search_documents(self):
        """Test document search endpoint."""
        response = client.post(
            "/v1/search",
            json={"query": "payment terms", "top_k": 5}
        )
        
        assert response.status_code == 200
        data = response.json()
        assert "results" in data
        assert isinstance(data["results"], list)
```

#### 4.2.2 Voice Integration Tests

```python
# tests/integration/test_voice.py
class TestVoicePipeline:
    def test_speech_to_text(self):
        """Test STT with sample audio."""
        # Load test audio file (sample_hello.wav)
        with open("tests/fixtures/sample_hello.wav", "rb") as f:
            response = client.post(
                "/v1/audio/transcriptions",
                files={"file": ("audio.wav", f, "audio/wav")},
                data={"language": "en"}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert "text" in data
        assert "hello" in data["text"].lower()
    
    def test_text_to_speech(self):
        """Test TTS generation."""
        response = client.post(
            "/v1/audio/speech",
            json={
                "model": "piper",
                "input": "Hello, this is a test.",
                "voice": "en_US-lessac-medium"
            }
        )
        
        assert response.status_code == 200
        # Verify audio content returned
        assert len(response.content) > 1000  # Some audio data
        content_type = response.headers.get("content-type", "")
        assert "audio" in content_type or "wav" in content_type
```

#### 4.2.3 OCR Integration Tests

```python
# tests/integration/test_ocr.py
class TestOCRPipeline:
    """OCR testing for all tiers - Basic, Premium, and Enterprise."""
    
    def test_ocr_image_upload_basic(self):
        """Test OCR image upload for Basic tier (10MB limit)."""
        # Load test image file
        with open("tests/fixtures/sample_document.png", "rb") as f:
            response = client.post(
                "/v1/ocr",
                files={"file": ("document.png", f, "image/png")},
                data={"language": "auto"}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert "text" in data
        assert "confidence" in data
        assert data["confidence"] >= 0.75  # Basic tier threshold
    
    def test_ocr_image_upload_premium(self):
        """Test OCR image upload for Premium tier (higher confidence threshold)."""
        with open("tests/fixtures/sample_document.png", "rb") as f:
            response = client.post(
                "/v1/ocr",
                files={"file": ("document.png", f, "image/png")},
                data={"language": "auto", "tier": "premium"}
            )
        
        assert response.status_code == 200
        data = response.json()
        assert data["confidence"] >= 0.80  # Premium tier threshold
    
    def test_ocr_file_size_limit_basic(self):
        """Test Basic tier 10MB file size limit."""
        # Create oversized image data (simulated)
        oversized_data = b"\x89PNG\r\n\x1a\n" + b"x" * (11 * 1024 * 1024)  # 11MB
        
        response = client.post(
            "/v1/ocr",
            files={"file": ("large.png", oversized_data, "image/png")}
        )
        
        assert response.status_code == 413  # Payload Too Large
        assert "10MB" in response.json()["detail"]
    
    def test_ocr_file_size_limit_premium(self):
        """Test Premium tier 50MB file size limit."""
        # Create test data within limit (40MB)
        valid_data = b"\x89PNG\r\n\x1a\n" + b"x" * (40 * 1024 * 1024)
        
        with patch('ocr_processor.process_image') as mock_process:
            mock_process.return_value = {"text": "test", "confidence": 0.85}
            response = client.post(
                "/v1/ocr",
                files={"file": ("medium.png", valid_data, "image/png")},
                data={"tier": "premium"}
            )
        
        assert response.status_code == 200
    
    def test_ocr_unsupported_format(self):
        """Test rejection of unsupported image formats."""
        response = client.post(
            "/v1/ocr",
            files={"file": ("document.gif", b"GIF89a...", "image/gif")}
        )
        
        assert response.status_code == 415  # Unsupported Media Type
        assert "not supported" in response.json()["detail"].lower()
    
    def test_ocr_language_detection(self):
        """Test automatic language detection across 20+ supported languages."""
        test_languages = ["en", "es", "fr", "de", "ja", "zh", "ar"]
        
        for lang in test_languages:
            with open(f"tests/fixtures/ocr_sample_{lang}.png", "rb") as f:
                response = client.post(
                    "/v1/ocr",
                    files={"file": (f"sample_{lang}.png", f, "image/png")},
                    data={"language": "auto"}
                )
            
            assert response.status_code == 200
            data = response.json()
            assert "languages" in data
            assert lang in data["languages"]
    
    def test_ocr_low_confidence_rejection(self):
        """Test that low-confidence OCR results are flagged appropriately."""
        with patch('ocr_processor.process_image') as mock_process:
            # Simulate low confidence result
            mock_process.return_value = {
                "text": "unclear text",
                "confidence": 0.65,
                "warning": "Low confidence - please try a clearer image"
            }
            
            with open("tests/fixtures/blurry_image.png", "rb") as f:
                response = client.post(
                    "/v1/ocr",
                    files={"file": ("blurry.png", f, "image/png")}
                )
            
            assert response.status_code == 200
            data = response.json()
            assert data["confidence"] < 0.75
            assert "warning" in data
    
    def test_ocr_batch_processing(self):
        """Test batch OCR processing for multiple images."""
        files = []
        for i in range(3):
            files.append((
                "file",
                (f"doc_{i}.png", b"\x89PNG\r\n\x1a\n" + b"x" * 1000, "image/png")
            ))
        
        with patch('ocr_processor.process_batch') as mock_batch:
            mock_batch.return_value = [
                {"text": f"Page {i}", "confidence": 0.90} for i in range(3)
            ]
            
            response = client.post(
                "/v1/ocr/batch",
                files=files
            )
        
        assert response.status_code == 200
        data = response.json()
        assert len(data["results"]) == 3
        for result in data["results"]:
            assert result["confidence"] >= 0.75
```

#### 4.2.4 Database Integration Tests

```python
# tests/integration/test_database.py
class TestDatabaseOperations:
    def test_conversation_crud(self, db):
        """Test create, read, update, delete of conversations."""
        # Create
        conv = db.create_conversation(
            metadata=ConversationMeta(title="CRUD Test")
        )
        assert conv.id is not None
        
        # Read
        retrieved = db.get_conversation(conv.id)
        assert retrieved.title == "CRUD Test"
        
        # Update (title change via new message)
        db.add_message(conv.id, Message(role="user", content="Update"))
        
        # Delete
        result = db.delete_conversation(conv.id)
        assert result is True
        
        # Verify deleted
        with pytest.raises(NotFoundError):
            db.get_conversation(conv.id)
    
    def test_database_integrity_after_crash_simulation(self, db):
        """Test database recovers from simulated crash."""
        # Add some data
        conv = db.create_conversation(metadata=ConversationMeta())
        db.add_message(conv.id, Message(role="user", content="Before crash"))
        
        # Simulate crash by not properly closing
        del db
        
        # Reopen and verify
        db2 = DataLayer(db.db_path)
        retrieved = db2.get_conversation(conv.id)
        assert retrieved is not None
        assert len(retrieved.messages) == 1
    
    def test_sqlite_wal_recovery(self, db):
        """Test WAL mode recovery."""
        # Checkpoint WAL
        result = db.check_and_repair_wal()
        assert result.success is True
```

### 4.3 Performance Testing

#### 4.3.1 Load Testing

```python
# tests/performance/test_load.py
import asyncio
import time
from concurrent.futures import ThreadPoolExecutor

class TestAPILoad:
    def test_concurrent_chat_requests(self):
        """Test handling of concurrent chat requests."""
        num_requests = 10
        
        def make_request(i):
            start = time.time()
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": f"Request {i}"}],
                    "max_tokens": 50
                }
            )
            elapsed = time.time() - start
            return response.status_code, elapsed
        
        with ThreadPoolExecutor(max_workers=num_requests) as executor:
            futures = [executor.submit(make_request, i) for i in range(num_requests)]
            results = [f.result() for f in futures]
        
        # All should succeed
        status_codes = [r[0] for r in results]
        assert all(code == 200 for code in status_codes)
        
        # Response times should be reasonable (accounting for queueing)
        times = [r[1] for r in results]
        avg_time = sum(times) / len(times)
        assert avg_time < 30  # Average under 30 seconds with queuing
    
    def test_token_rate_under_load(self):
        """Measure token generation rate under sustained load."""
        import statistics
        
        rates = []
        for _ in range(5):
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": "Write a paragraph about AI."}],
                    "max_tokens": 200
                }
            )
            
            data = response.json()
            # Extract timing from usage or headers
            tokens = data["usage"]["completion_tokens"]
            # Assume we tracked timing
            rate = tokens / elapsed_time  # tok/s
            rates.append(rate)
        
        mean_rate = statistics.mean(rates)
        assert mean_rate >= 15  # At least 15 tok/s average
        assert min(rates) >= 5  # Worst case at least 5 tok/s
```

#### 4.3.2 Memory Pressure Testing

```python
# tests/performance/test_memory.py
import psutil
import gc

class TestMemoryBehavior:
    def test_memory_growth_over_time(self):
        """Test for memory leaks over extended operation."""
        initial_memory = psutil.Process().memory_info().rss
        
        # Run 50 chat completions
        for i in range(50):
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": f"Message {i}"}],
                    "max_tokens": 100
                }
            )
            assert response.status_code == 200
        
        # Force garbage collection
        gc.collect()
        
        final_memory = psutil.Process().memory_info().rss
        growth = (final_memory - initial_memory) / 1024 / 1024  # MB
        
        # Memory growth should be bounded (some growth acceptable due to caching)
        assert growth < 500  # Less than 500MB growth
    
    def test_graceful_degradation_under_memory_pressure(self):
        """Test system responds correctly to low memory."""
        # Simulate memory pressure by creating large objects
        large_objects = []
        
        try:
            # Consume memory until warning threshold
            while psutil.virtual_memory().available > 2 * 1024 * 1024 * 1024:  # Keep 2GB free
                large_objects.append(bytearray(100 * 1024 * 1024))  # 100MB chunks
            
            # Verify system still responds
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": "Test under pressure"}],
                    "max_tokens": 50
                }
            )
            
            # Should succeed or gracefully fail
            assert response.status_code in [200, 503]  # OK or Service Unavailable
            
        finally:
            # Cleanup
            large_objects.clear()
            gc.collect()
```

#### 4.3.3 Thermal Testing

```python
# tests/performance/test_thermal.py
class TestThermalManagement:
    def test_temperature_during_sustained_inference(self):
        """Monitor temperature during 10-minute sustained load."""
        import time
        
        temperatures = []
        start_time = time.time()
        
        # Run continuous inference for 10 minutes
        while time.time() - start_time < 600:  # 10 minutes
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": "Generate a long story."}],
                    "max_tokens": 500
                }
            )
            
            # Sample temperature every 30 seconds
            if len(temperatures) == 0 or time.time() - last_sample > 30:
                temp = hardware.get_cpu_temperature()
                temperatures.append(temp)
                last_sample = time.time()
                
                # Verify not critical
                assert temp < 85, f"Temperature critical: {temp}°C"
        
        # Verify throttling occurred if needed
        max_temp = max(temperatures)
        assert max_temp < 80, f"Temperature exceeded 80°C: {max_temp}°C"
    
    def test_token_rate_at_high_temperature(self):
        """Verify token rate degrades gracefully at high temperature."""
        # Warm up to higher temperature
        for _ in range(10):
            client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": "Load test"}],
                    "max_tokens": 200
                }
            )
        
        temp = hardware.get_cpu_temperature()
        
        # Measure token rate at elevated temperature
        if temp > 70:
            response = client.post(
                "/v1/chat/completions",
                json={
                    "model": "llama-3.2-3b",
                    "messages": [{"role": "user", "content": "Measure speed"}],
                    "max_tokens": 100
                }
            )
            
            # Should still be functional, possibly slower
            assert response.status_code == 200
```

### 4.4 End-to-End (E2E) Testing

#### 4.4.1 Full Conversation Flow

```python
# tests/e2e/test_conversation_flow.py
class TestFullConversation:
    def test_complete_chat_session(self):
        """Test full conversation from start to finish."""
        # 1. Create new conversation
        response = client.post("/v1/conversations", json={
            "title": "E2E Test",
            "model": "llama-3.2-3b"
        })
        conv_id = response.json()["id"]
        
        # 2. Send multiple messages
        messages = [
            "What is 2+2?",
            "Tell me a joke.",
            "What was my first question?"  # Tests context memory
        ]
        
        for msg in messages:
            response = client.post("/v1/chat/completions", json={
                "model": "llama-3.2-3b",
                "messages": [{"role": "user", "content": msg}]
            })
            assert response.status_code == 200
            
            # Verify streaming or complete response
            data = response.json()
            assert len(data["choices"][0]["message"]["content"]) > 0
        
        # 3. Retrieve conversation history
        response = client.get(f"/v1/conversations/{conv_id}")
        history = response.json()
        assert len(history["messages"]) >= len(messages) * 2  # User + assistant per message
        
        # 4. Delete conversation
        response = client.delete(f"/v1/conversations/{conv_id}")
        assert response.status_code == 200

class TestVoiceE2E:
    def test_voice_to_response_flow(self):
        """Test complete voice interaction."""
        # 1. User speaks (simulated audio file)
        with open("tests/fixtures/what_is_weather.wav", "rb") as f:
            response = client.post(
                "/v1/audio/transcriptions",
                files={"file": f},
                data={"language": "en"}
            )
        
        assert response.status_code == 200
        query = response.json()["text"]
        assert "weather" in query.lower()
        
        # 2. Send transcribed query to chat
        response = client.post("/v1/chat/completions", json={
            "model": "llama-3.2-3b",
            "messages": [{"role": "user", "content": query}]
        })
        
        answer = response.json()["choices"][0]["message"]["content"]
        
        # 3. Convert response to speech
        response = client.post("/v1/audio/speech", json={
            "input": answer,
            "voice": "en_US-lessac-medium"
        })
        
        assert response.status_code == 200
        assert len(response.content) > 1000  # Got audio data
```

#### 4.4.2 Document RAG E2E (Premium)

```python
# tests/e2e/test_rag_flow.py
class TestRAGWorkflow:
    def test_full_document_upload_to_answer(self):
        """Test complete RAG workflow."""
        # 1. Upload document
        with open("tests/fixtures/contract_sample.pdf", "rb") as f:
            response = client.post(
                "/v1/files",
                files={"file": ("contract.pdf", f, "application/pdf")},
                data={"auto_index": "true"}
            )
        
        doc_id = response.json()["id"]
        
        # 2. Wait for indexing (poll)
        for _ in range(30):  # Max 30 seconds
            time.sleep(1)
            response = client.get(f"/v1/files/{doc_id}")
            if response.json()["index_status"] == "indexed":
                break
        
        assert response.json()["index_status"] == "indexed"
        
        # 3. Ask question about document
        response = client.post("/v1/chat/completions/rag", json={
            "model": "llama-3.2-3b",
            "messages": [{"role": "user", "content": "What are the payment terms?"}],
            "rag_options": {
                "enabled": True,
                "citation_style": "inline"
            }
        })
        
        assert response.status_code == 200
        data = response.json()
        
        # 4. Verify citations present
        assert "rag_context" in data
        assert len(data["rag_context"]["used_documents"]) > 0
        
        # 5. Verify content references document
        content = data["choices"][0]["message"]["content"]
        assert "[" in content and "]" in content  # Has citations
```

### 4.5 Production Verification

#### 4.5.1 Post-Deployment Sanity Check

```python
# scripts/production_sanity_check.py
#!/usr/bin/env python3
"""Run after deployment to verify system health."""

def production_sanity_check():
    """Verify all critical functions work in production."""
    checks = []
    
    # 1. API health check
    try:
        response = requests.get("http://localhost:8080/status")
        assert response.status_code == 200
        checks.append(("API Status", "PASS"))
    except Exception as e:
        checks.append(("API Status", f"FAIL: {e}"))
    
    # 2. Model availability
    try:
        response = requests.get("http://localhost:8080/v1/models")
        models = response.json()["data"]
        assert len(models) > 0
        checks.append(("Model Availability", "PASS"))
    except Exception as e:
        checks.append(("Model Availability", f"FAIL: {e}"))
    
    # 3. Simple inference
    try:
        response = requests.post(
            "http://localhost:8080/v1/chat/completions",
            json={
                "model": models[0]["id"],
                "messages": [{"role": "user", "content": "Hi"}],
                "max_tokens": 10
            }
        )
        assert response.status_code == 200
        checks.append(("Basic Inference", "PASS"))
    except Exception as e:
        checks.append(("Basic Inference", f"FAIL: {e}"))
    
    # 4. Database connectivity
    try:
        conn = sqlite3.connect("/data/privateai.db")
        cursor = conn.cursor()
        cursor.execute("SELECT COUNT(*) FROM conversations")
        conn.close()
        checks.append(("Database", "PASS"))
    except Exception as e:
        checks.append(("Database", f"FAIL: {e}"))
    
    # 5. Storage space
    try:
        disk = psutil.disk_usage('/data')
        free_gb = disk.free / 1024 / 1024 / 1024
        assert free_gb > 1  # At least 1GB free
        checks.append(("Storage", f"PASS ({free_gb:.1f}GB free)"))
    except Exception as e:
        checks.append(("Storage", f"FAIL: {e}"))
    
    # 6. Memory
    try:
        mem = psutil.virtual_memory()
        available_gb = mem.available / 1024 / 1024 / 1024
        checks.append(("Memory", f"PASS ({available_gb:.1f}GB available)"))
    except Exception as e:
        checks.append(("Memory", f"FAIL: {e}"))
    
    # Print report
    print("=" * 50)
    print("PRODUCTION SANITY CHECK REPORT")
    print("=" * 50)
    for check, result in checks:
        status = "✓" if "PASS" in result else "✗"
        print(f"{status} {check}: {result}")
    
    all_pass = all("PASS" in r for _, r in checks)
    print("=" * 50)
    print(f"Overall: {'ALL CHECKS PASSED' if all_pass else 'SOME CHECKS FAILED'}")
    
    return all_pass

if __name__ == "__main__":
    import sys
    success = production_sanity_check()
    sys.exit(0 if success else 1)
```

#### 4.5.2 Test Coverage Requirements


| Component                  | Unit Coverage | Integration Coverage        | Notes                    |
| -------------------------- | ------------- | --------------------------- | ------------------------ |
| **API Endpoints**          | ≥85%          | All endpoints tested        | Use FastAPI TestClient   |
| **Model Manager**          | ≥90%          | Load/unload/switch tested   | Mock llama.cpp for speed |
| **Data Layer**             | ≥85%          | CRUD, integrity checked     | Use temp databases       |
| **Voice Engine**           | ≥70%          | STT, TTS pipelines          | Include sample audio     |
| **RAG Pipeline** (Premium) | ≥80%          | Upload, index, search, cite | Full workflow tests      |
| **Skills System**          | ≥80%          | Load, execute, sandbox      | Test skill isolation     |
| **Hardware Layer**         | ≥70%          | Mock-based                  | Physical tests separate  |
| **Configuration**          | ≥90%          | Validation, migration       | Test all config paths    |
| **Memory Management**      | ≥75%          | Pressure, degradation       | Simulate low memory      |


**Coverage Tracking**:

```ini
# .coveragerc
[run]
source = src
omit = 
    */tests/*
    */migrations/*
    */venv/*
    src/main.py  # Entry point

[report]
exclude_lines =
    pragma: no cover
    def __repr__
    raise AssertionError
    raise NotImplementedError
    if __name__ == .__main__.:

fail_under = 80
```

---

## 5. Code Quality Standards

### 5.1 Coding Standards

#### 5.1.1 Python Style (PEP 8 + Strict)

```ini
# setup.cfg or pyproject.toml
[flake8]
max-line-length = 100
extend-ignore = E203, W503
exclude = 
    .git,
    __pycache__,
    venv,
    migrations
max-complexity = 10

[pylint.messages_control]
disable = 
    C0114,  # missing-module-docstring
    C0115,  # missing-class-docstring
    C0116,  # missing-function-docstring
    R0903,  # too-few-public-methods (dataclasses)
    R0913,  # too-many-arguments (dependency injection)

[tool.black]
line-length = 100
target-version = ['py311']
include = '\.pyi?$'
extend-exclude = '''
/(
    migrations
)/
'''

[tool.isort]
profile = "black"
line_length = 100
known_first_party = ["privateai"]
```

**Enforcement**:

- Pre-commit hooks: black, isort, flake8
- CI pipeline: All checks must pass
- No commits with lint violations (pre-commit blocks)

#### 5.1.2 Type Hints (Strict)

```python
# Required: All function parameters and return types
from typing import Optional, List, Dict, Any

def process_message(
    message: ChatMessage,
    context: Optional[List[ChatMessage]] = None,
    max_tokens: int = 100
) -> GenerationResult:
    """Process a chat message and generate response.
    
    Args:
        message: The incoming message to process
        context: Previous messages for context
        max_tokens: Maximum tokens to generate
        
    Returns:
        GenerationResult with response and metadata
    """
    ...

# All class attributes typed
class Conversation:
    id: str
    title: Optional[str]
    messages: List[Message]
    created_at: datetime
    
    def __init__(self, id: str, title: Optional[str] = None) -> None:
        self.id = id
        self.title = title
        self.messages: List[Message] = []
        self.created_at = datetime.now()
```

**Type Checking**:

```bash
# CI pipeline
mypy src --strict --ignore-missing-imports
```

#### 5.1.3 Documentation Standards

**Docstring Format (Google Style)**:

```python
def search_documents(
    self,
    query: str,
    filter: Optional[SearchFilter] = None,
    top_k: int = 5
) -> List[SearchResult]:
    """Semantic search across indexed documents.
    
    Process:
        1. Embed query using embedding model
        2. Perform vector similarity search in ChromaDB
        3. Filter results by metadata if filter provided
        4. Rank by similarity score
        
    Args:
        query: Natural language search query
        filter: Optional metadata filters (document IDs, date range, tags)
        top_k: Maximum number of results to return (1-20)
        
    Returns:
        Ranked list of SearchResult objects with text snippets and
        citation information. Empty list if no relevant documents found.
        
    Raises:
        SearchError: If vector database is unavailable or query embedding fails
        ValueError: If top_k is outside valid range (1-20)
        
    Example:
        >>> results = data_layer.search_documents(
        ...     "payment terms",
        ...     filter=SearchFilter(document_ids=["doc_123"]),
        ...     top_k=3
        ... )
        >>> len(results)
        3
    """
```

### 5.2 Code Review

#### 5.2.1 Review Checklist

**Security**:

- No hardcoded secrets or API keys
- Input validation on all API endpoints
- SQL injection prevention (parameterized queries)
- Path traversal prevention on file operations
- XSS prevention on any user content display

**Performance**:

- No N+1 queries to database
- Async used for I/O operations
- Large files processed in chunks
- Memory-intensive operations bounded
- Caching strategy considered

**Reliability**:

- Error handling for all external calls
- Graceful degradation paths
- Timeouts on all network operations
- Resource cleanup (files, connections)
- Idempotency for retry-able operations

**Maintainability**:

- Type hints complete
- Docstrings for public methods
- Complexity < 10 (cyclomatic)
- No code duplication (DRY)
- Tests added for new functionality

**Privacy**:

- No logging of PII or conversation content
- Telemetry opt-in only, anonymized
- Data retention policies respected
- Encryption at rest for sensitive data

#### 5.2.2 Review Process

1. **Automated checks** (must pass before human review):
  - CI tests pass
  - Coverage doesn't decrease
  - Linting clean
  - Type checking passes
  - Security scan (bandit, safety)
2. **Human review** (required for all changes):
  - Minimum 1 reviewer for most changes
  - 2 reviewers for critical components (security, billing, API contracts)
  - Domain expert for specialized areas (ML, hardware, compliance)
3. **Review turnaround**:
  - Target: 24 hours for first review
  - Urgent (hotfix): 4 hours

---

## 6. Items to Confirm

1. **Test Environment**: Do we need dedicated test hardware (Pi CM5) or sufficient with emulation?
2. **CI Hardware**: Can we run tests on actual CM5 hardware in CI, or only x86 emulation?
3. **Load Testing Scale**: Is 10 concurrent users sufficient for load testing, or need higher?
4. **E2E Test Frequency**: Run full E2E suite on every PR (slow) or nightly (risk of catching late)?
5. **Performance Regression**: Store performance metrics over time to detect regressions?
6. **Production Monitoring**: What monitoring stack? (Prometheus/Grafana, custom, or none for privacy?)
7. **Test Data**: Can we use real conversation samples for testing, or need synthetic only (privacy)?
8. **Hardware Testing**: Who maintains test hardware lab? How many devices in test pool?
9. **Chaos Testing**: Do we intentionally inject failures (kill processes, corrupt data) for resilience testing?
10. **User Acceptance Testing**: Beta program size and duration before GA?

---

*Document generated: April 6, 2026*
*Based on: Requirements, Technical Research, Architecture (Basic + Premium), Risk Assessment*
*Status: Ready for test plan implementation*