# Architecture Design Document - PREMIUM/ENTERPRISE TIER

> **Scope**: This architecture extends the Basic tier with **RAG (Retrieval-Augmented Generation)** capabilities,
> **document management**, **semantic search**, and **enterprise features**.
>
> **Base Architecture**: Built on and extends `03_Architecture_Design_Document_BASIC.md`
>
> **Target Users**: Power users, developers, and enterprises requiring document analysis and knowledge management

---

## 1. System Architecture

### 1.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                    PRIVATE AI DEVICE - PREMIUM TIER (Edge Computer)                │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌─────────────┐   │
│  │   Hardware   │    │   OS/Kernel  │    │  AI Runtime  │    │    API      │   │
│  │    Layer     │◄──►│   (Linux)    │◄──►│  (llama.cpp) │◄──►│   Server    │   │
│  │   (16GB+)    │    │   (Alpine)   │    │   (Multi)    │    │  (FastAPI)  │   │
│  └──────────────┘    └──────────────┘    └──────────────┘    └──────┬──────┘   │
│                                                                       │         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐          │         │
│  │   Voice      │    │   Skills     │    │   Data Layer │          │         │
│  │   Engine     │◄──►│   System     │◄──►│   (Extended) │◄─────────┘         │
│  │(Whisper/    │    │  (MCP +      │    │ ┌──────────┐ │                      │
│  │  Piper)     │    │   Markdown)  │    │ │ SQLite   │ │  ◄── Basic Tier     │
│  └──────────────┘    └──────────────┘    │ │ ChromaDB │ │  ◄── Premium Add    │
│                                          │ │ OCR      │ │                      │
│  ┌──────────────┐    ┌──────────────┐  │ │ (Tess.)  │ │                      │
│  │   24/7 Agent │    │   PWA        │  │ └──────────┘ │                      │
│  │   Scheduler  │    │   Server     │  │              │                      │
│  │ (File Watch) │    │  (+RAG UI)   │  └──────────────┘                      │
│  └──────────────┘    └──────────────┘                                       │
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                    DOCUMENT & RAG PIPELINE                            │  │
│  │                                                                       │  │
│  │  ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐        │  │
│  │  │  Upload  │──►│   OCR    │──►│  Chunk   │──►│  Embed   │        │  │
│  │  │  (PWA)   │   │(Tesser.)│   │& Parse   │   │ (MiniLM) │        │  │
│  │  └──────────┘   └──────────┘   └──────────┘   └────┬─────┘        │  │
│  │                                                    │                │  │
│  │                                                    ▼                │  │
│  │  ┌──────────┐   ┌──────────┐   ┌──────────┐   ┌──────────┐        │  │
│  │  │  Query   │◄──│  Hybrid  │◄──│ Similar. │◄──│ ChromaDB │        │  │
│  │  │  (API)   │   │  Search  │   │  Search  │   │  Vector  │        │  │
│  │  └────┬─────┘   └──────────┘   └──────────┘   └──────────┘        │  │
│  │       │                                                              │  │
│  │       └──────────────────────────────────────────────┐               │  │
│  │                                                    ▼               │  │
│  │  ┌────────────────────────────────────────────────────────────┐     │  │
│  │  │              RAG Response Generation                      │     │  │
│  │  │  Context: User Query + Retrieved Document Chunks + LLM   │     │  │
│  │  └────────────────────────────────────────────────────────────┘     │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ WiFi / Bluetooth / USB / Ethernet
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER DEVICES (Client Side)                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐        │
│  │   PWA Companion  │  │  Native Apps     │  │   API Clients    │        │
│  │   (+Document UI) │  │  (Optional)      │  │  (Developer)       │        │
│  │                  │  │                  │  │                  │        │
│  │ • Chat UI        │  │ • Background     │  │ • Custom Apps    │        │
│  │ • Document       │  │   voice wake     │  │ • IDE Extensions │        │
│  │   Upload/Drop    │  │ • Richer         │  │ • Automation     │        │
│  │ • RAG Search     │  │   integrations   │  │   Scripts        │        │
│  │ • Citation View  │  │ • SMB/Network  │  │ • SIEM/Logging   │        │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘        │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Module Breakdown - Premium Extensions


| Module             | Responsibility                      | Premium Additions                                                             |
| ------------------ | ----------------------------------- | ----------------------------------------------------------------------------- |
| **Hardware Layer** | Physical interfaces, sensors, power | Larger storage (128GB+ NVMe), 16GB RAM, e-ink display option                  |
| **OS/Kernel**      | System services, drivers            | FUSE filesystems for SMB/NFS, larger swap for OCR processing                  |
| **AI Runtime**     | Model loading, inference            | Multi-model hot-swapping, embedding model for RAG                             |
| **Voice Engine**   | STT/TTS                             | Same as Basic (Whisper + Piper)                                               |
| **API Server**     | REST/WebSocket endpoints            | **Document endpoints**: `/v1/files`, `/v1/documents`, `/v1/search`, `/v1/rag` |
| **Skills System**  | MCP skills                          | **File tools**: `file.read`, `file.search`, `file.watch`                      |
| **24/7 Agent**     | Scheduled tasks                     | **File watch triggers**: Monitor directories, auto-index new documents        |
| **Data Layer**     | Persistence                         | **Extended**: SQLite + ChromaDB + OCR pipeline + document storage             |
| **PWA Server**     | Web app serving                     | **Extended UI**: Document upload, RAG search, citation viewer                 |


### 1.3 Premium-Only Data Flows

```
Document Upload & Indexing Flow:
  PWA Upload (PDF/DOCX/Image) → API Server → OCR (Tesseract) →
  Text Extraction → Chunking (Recursive/Token) → 
  Embedding (all-MiniLM-L6-v2) → ChromaDB Storage
                                      ↓
                              Document Metadata → SQLite

RAG Query Flow:
  User Query → API Server → Embedding (same model) → 
  ChromaDB Similarity Search (top_k=5-10) → 
  Retrieve Chunks + Metadata → Format Context →
  AI Runtime (LLM with RAG prompt) → Streaming Response + Citations

Agent File Watch Flow:
  24/7 Agent (file_watch trigger) → New file detected →
  Auto-trigger indexing pipeline → Notification on completion
```

---

## 2. Module Interface Definitions - Premium Extensions

### 2.1 Extended Data Layer Module (Premium Tier)

```python
class DataLayerPremium(DataLayer):
    """Extended Data Layer with RAG capabilities.
    
    Inherits from Basic tier DataLayer and adds:
    - ChromaDB vector database integration
    - Document management and indexing
    - OCR pipeline (Tesseract)
    - Semantic search capabilities
    
    Note: This extends the Basic DataLayer - all conversation/preferences
    methods from Basic tier remain available.
    """
    
    def __init__(self, 
                 db_path: Path,
                 vector_db_path: Path,  # NEW: ChromaDB storage path
                 documents_path: Path,     # NEW: Document storage directory
                 config: DataConfigPremium) -> None:
        """Initialize premium data layer with RAG support.
        
        Args:
            db_path: Path to SQLite database (inherited)
            vector_db_path: Path to ChromaDB persistent storage (NEW)
            documents_path: Directory for uploaded document files (NEW)
            config: Extended configuration with OCR and embedding settings
        """
        super().__init__(db_path, config)
        self.vector_db_path = vector_db_path
        self.documents_path = documents_path
        self.chroma_client = None  # Initialized in _init_chroma()
        self.embedding_model = None  # sentence-transformers model
        self.ocr_engine = None  # Tesseract OCR
        
    # ==================== DOCUMENT MANAGEMENT ====================
    
    def upload_document(self, 
                       file_data: Union[BytesIO, Path],
                       filename: str,
                       mime_type: str,
                       metadata: Optional[DocumentMetadata] = None,
                       auto_index: bool = True) -> DocumentUploadResult:
        """Upload and store a document for potential RAG indexing.
        
        Args:
            file_data: File content as bytes or file path
            filename: Original filename
            mime_type: MIME type (application/pdf, image/png, etc.)
            metadata: Optional title, author, tags, description
            auto_index: Whether to immediately start indexing pipeline
            
        Returns:
            Upload result with document_id, storage_path, status
            
        Raises:
            StorageError: If insufficient storage space
            UnsupportedFormatError: If file type not supported for OCR
        """
        pass
    
    def delete_document(self, document_id: str, 
                       delete_vectors: bool = True) -> bool:
        """Delete a document and optionally its vector embeddings.
        
        Args:
            document_id: Document to delete
            delete_vectors: Also delete from ChromaDB (default True)
            
        Returns:
            True if successfully deleted
        """
        pass
    
    def list_documents(self, 
                      filter: Optional[DocumentFilter] = None,
                      include_indexing_status: bool = True,
                      limit: int = 100) -> List[DocumentInfo]:
        """List all uploaded documents with metadata.
        
        Args:
            filter: Filter by status (indexed, pending, failed), date, tags
            include_indexing_status: Include processing status and error info
            limit: Maximum documents to return
            
        Returns:
            List of document metadata including:
            - id, filename, size, mime_type
            - indexing_status: 'pending', 'processing', 'indexed', 'failed'
            - chunk_count: Number of vector chunks created
            - error_message: If indexing failed
        """
        pass
    
    def get_document(self, document_id: str) -> Optional[DocumentDetail]:
        """Get detailed information about a specific document.
        
        Args:
            document_id: Document to retrieve
            
        Returns:
            Document details including metadata, indexing status, 
            extracted text preview (first 1000 chars)
        """
        pass
    
    # ==================== OCR & INDEXING PIPELINE ====================
    
    def index_document(self, 
                      document_id: str,
                      chunk_size: int = 512,
                      chunk_overlap: int = 50,
                      extract_images: bool = True) -> IndexingResult:
        """Process document through OCR, chunking, and embedding pipeline.
        
        Pipeline stages:
        1. Load document from storage
        2. OCR text extraction (Tesseract for images/PDFs)
        3. Text cleaning and normalization
        4. Intelligent chunking (by paragraph, token, or semantic)
        5. Generate embeddings (all-MiniLM-L6-v2: 384 dimensions)
        6. Store in ChromaDB with metadata
        7. Update SQLite with indexing status
        
        Args:
            document_id: Document to index
            chunk_size: Target tokens per chunk (256-1024 typical)
            chunk_overlap: Overlapping tokens between chunks (0-200)
            extract_images: OCR embedded images in PDFs
            
        Returns:
            Indexing result with:
            - success: Boolean
            - chunks_created: Number of vector entries
            - tokens_extracted: Total text tokens
            - processing_time_ms: Duration
            - error: Error message if failed
        """
        pass
    
    def reindex_document(self, 
                        document_id: str,
                        chunk_strategy: ChunkStrategy = ChunkStrategy.RECURSIVE) -> IndexingResult:
        """Re-index a document with different chunking strategy.
        
        Deletes existing vectors and re-runs indexing pipeline.
        
        Args:
            document_id: Document to reindex
            chunk_strategy: Chunking approach (FIXED, RECURSIVE, SEMANTIC)
            
        Returns:
            New indexing result
        """
        pass
    
    def get_indexing_progress(self, document_id: str) -> IndexingProgress:
        """Get current indexing progress for a document.
        
        Args:
            document_id: Document being indexed
            
        Returns:
            Progress info: stage (ocr/chunking/embeddings), percent complete
        """
        pass
    
    def cancel_indexing(self, document_id: str) -> bool:
        """Cancel an in-progress indexing operation.
        
        Args:
            document_id: Document to stop indexing
            
        Returns:
            True if cancelled (may leave partial vectors)
        """
        pass
    
    # ==================== SEMANTIC SEARCH (RAG) ====================
    
    def search_documents(self, 
                        query: str,
                        filter: Optional[SearchFilter] = None,
                        top_k: int = 5,
                        min_similarity: float = 0.7) -> List[SearchResult]:
        """Semantic search across indexed documents using vector similarity.
        
        Process:
        1. Embed query using same model as documents
        2. ChromaDB similarity search (cosine/dot product)
        3. Filter by document metadata if specified
        4. Rank by similarity score
        5. Return with text snippets and citations
        
        Args:
            query: Natural language search query
            filter: Optional filters (document_ids, date_range, tags)
            top_k: Maximum results to return (1-20)
            min_similarity: Minimum similarity score threshold (0.0-1.0)
            
        Returns:
            Ranked search results with:
            - chunk_id: Unique chunk identifier
            - document_id: Parent document
            - document_title: Human-readable source
            - text: Relevant text snippet (with surrounding context)
            - similarity_score: Match confidence (0.0-1.0)
            - page_number: Source page if available
            - citation: Formatted citation string
        """
        pass
    
    def hybrid_search(self,
                     query: str,
                     filter: Optional[SearchFilter] = None,
                     top_k: int = 5,
                     vector_weight: float = 0.7,
                     keyword_weight: float = 0.3) -> List[SearchResult]:
        """Combined semantic + keyword search for better recall.
        
        Args:
            query: Search query
            filter: Metadata filters
            top_k: Number of results
            vector_weight: Weight for semantic search (0.0-1.0)
            keyword_weight: Weight for keyword/BM25 search (0.0-1.0)
            
        Returns:
            Combined and re-ranked search results
        """
        pass
    
    def get_context_for_rag(self,
                           query: str,
                           conversation_history: Optional[List[Message]] = None,
                           max_context_tokens: int = 2000,
                           max_chunks: int = 5) -> RAGContext:
        """Generate formatted context string for RAG prompt.
        
        This is the main method used by the API server to augment
        LLM prompts with relevant document context.
        
        Args:
            query: Current user query
            conversation_history: Previous messages for context
            max_context_tokens: Maximum tokens for document context
            max_chunks: Maximum document chunks to include
            
        Returns:
            RAG context with:
            - context_string: Formatted document excerpts
            - citations: List of source documents
            - token_count: Total context tokens
            - has_results: Whether any relevant docs found
        """
        pass
    
    # ==================== CHROMADB MANAGEMENT ====================
    
    def _init_chroma(self) -> None:
        """Initialize ChromaDB client and collections."""
        pass
    
    def get_collection_stats(self) -> CollectionStats:
        """Get statistics about the vector database.
        
        Returns:
            Stats: total_documents, total_chunks, db_size_mb, 
                  embedding_model, last_indexed
        """
        pass
    
    def optimize_index(self) -> OptimizationResult:
        """Run ChromaDB maintenance (vacuum, reindex) for performance.
        
        Returns:
            Optimization metrics: space_reclaimed, time_taken
        """
        pass
    
    def export_vectors(self, 
                       output_path: Path,
                       format: VectorExportFormat = VectorExportFormat.CHROMA) -> ExportResult:
        """Export vector database for backup or migration.
        
        Args:
            output_path: Destination for export
            format: Export format (CHROMA, JSONL, HDF5)
            
        Returns:
            Export result with file size, chunk count
        """
        pass
    
    def import_vectors(self,
                      import_path: Path,
                      merge_strategy: VectorMergeStrategy = VectorMergeStrategy.REPLACE) -> ImportResult:
        """Import vector database from backup.
        
        Args:
            import_path: Path to exported vectors
            merge_strategy: How to handle conflicts
            
        Returns:
            Import result with chunks imported, errors
        """
        pass
    
    # ==================== BATCH OPERATIONS ====================
    
    def batch_upload_documents(self,
                              files: List[UploadFile],
                              metadata: Optional[BatchMetadata] = None) -> BatchUploadResult:
        """Upload multiple documents in parallel.
        
        Args:
            files: List of files to upload
            metadata: Shared metadata or per-file mapping
            
        Returns:
            Batch result with per-file status
        """
        pass
    
    def batch_index_documents(self,
                             document_ids: List[str],
                             priority: IndexingPriority = IndexingPriority.NORMAL) -> BatchIndexingResult:
        """Index multiple documents with queue management.
        
        Args:
            document_ids: Documents to index
            priority: Processing priority (LOW, NORMAL, HIGH)
            
        Returns:
            Batch result with queue position and estimated time
        """
        pass
```

### 2.2 Extended API Server Module (Premium Tier)

```python
class APIServerPremium(APIServer):
    """Extended API Server with document and RAG endpoints.
    
    Inherits all Basic tier endpoints and adds:
    - File upload/management
    - Document indexing
    - Semantic search
    - RAG-augmented chat
    """
    
    def __init__(self,
                 model_manager: ModelManager,
                 voice_engine: VoiceEngine,
                 skills_system: SkillsSystem,
                 data_layer: DataLayerPremium,  # Extended data layer
                 config: APIConfigPremium) -> None:
        """Initialize with Premium data layer."""
        super().__init__(model_manager, voice_engine, skills_system, 
                        data_layer, config)
        self.data_layer: DataLayerPremium = data_layer  # Type hint for IDE
    
    # ==================== FILE UPLOAD ENDPOINTS ====================
    
    async def upload_file(self,
                         file: UploadFile,
                         title: Optional[str] = None,
                         description: Optional[str] = None,
                         tags: Optional[List[str]] = None,
                         auto_index: bool = True) -> FileUploadResponse:
        """POST /v1/files - Upload a document file.
        
        Accepts: PDF, DOCX, TXT, MD, PNG, JPG, TIFF, etc.
        Max size: 50MB (configurable)
        
        Args:
            file: FastAPI UploadFile
            title: Optional document title
            description: Optional description
            tags: Optional category tags
            auto_index: Start indexing immediately
            
        Returns:
            FileUploadResponse:
            - id: document_id
            - filename: stored name
            - status: 'uploaded', 'indexing', 'indexed'
            - size_bytes: file size
        """
        pass
    
    async def upload_files_batch(self,
                                files: List[UploadFile],
                                metadata: BatchMetadata) -> BatchUploadResponse:
        """POST /v1/files/batch - Upload multiple files.
        
        Args:
            files: Multiple files
            metadata: Shared or per-file metadata
            
        Returns:
            Batch response with per-file status
        """
        pass
    
    async def list_files(self,
                        status: Optional[str] = None,
                        tags: Optional[List[str]] = None,
                        date_from: Optional[datetime] = None,
                        date_to: Optional[datetime] = None,
                        limit: int = 100,
                        offset: int = 0) -> FileListResponse:
        """GET /v1/files - List uploaded documents.
        
        Query params:
        - status: 'all', 'pending', 'indexed', 'failed'
        - tags: Filter by tags
        - date_from/to: Date range
        
        Returns:
            Paginated list of files with metadata
        """
        pass
    
    async def get_file(self, file_id: str) -> FileDetailResponse:
        """GET /v1/files/{file_id} - Get document details.
        
        Returns:
            FileDetail with metadata, indexing status, preview
        """
        pass
    
    async def delete_file(self, file_id: str) -> DeleteResponse:
        """DELETE /v1/files/{file_id} - Delete document.
        
        Also deletes vectors from ChromaDB.
        
        Returns:
            Success confirmation
        """
        pass
    
    async def download_file(self, file_id: str) -> FileResponse:
        """GET /v1/files/{file_id}/download - Download original file.
        
        Returns:
            File download with original filename and mime type
        """
        pass
    
    # ==================== DOCUMENT INDEXING ENDPOINTS ====================
    
    async def index_file(self,
                        file_id: str,
                        chunk_size: int = 512,
                        chunk_overlap: int = 50,
                        chunk_strategy: str = "recursive") -> IndexingResponse:
        """POST /v1/files/{file_id}/index - Start indexing pipeline.
        
        Args:
            file_id: Document to index
            chunk_size: Target chunk size in tokens
            chunk_overlap: Overlapping tokens
            chunk_strategy: 'fixed', 'recursive', 'semantic'
            
        Returns:
            Indexing job status with estimated time
        """
        pass
    
    async def get_indexing_status(self, file_id: str) -> IndexingStatusResponse:
        """GET /v1/files/{file_id}/index - Check indexing progress.
        
        Returns:
            Current stage, progress percentage, chunks created
        """
        pass
    
    async def cancel_indexing(self, file_id: str) -> CancelResponse:
        """DELETE /v1/files/{file_id}/index - Cancel indexing.
        
        Returns:
            Cancellation confirmation
        """
        pass
    
    async def reindex_file(self,
                          file_id: str,
                          chunk_strategy: str = "recursive") -> IndexingResponse:
        """POST /v1/files/{file_id}/reindex - Re-index with new strategy.
        
        Deletes existing vectors and re-runs pipeline.
        
        Returns:
            New indexing job status
        """
        pass
    
    # ==================== SEMANTIC SEARCH ENDPOINTS ====================
    
    async def search_documents(self,
                              query: str,
                              document_ids: Optional[List[str]] = None,
                              top_k: int = 5,
                              min_score: float = 0.7) -> SearchResponse:
        """POST /v1/search - Semantic search across documents.
        
        Args:
            query: Natural language query
            document_ids: Limit search to specific documents (optional)
            top_k: Number of results (1-20)
            min_score: Minimum similarity threshold
            
        Returns:
            SearchResponse with ranked results:
            - results: List of SearchResult
            - total_found: Total matching chunks
            - query_embedding_time_ms: Time to embed query
            - search_time_ms: Vector search time
        """
        pass
    
    async def hybrid_search(self,
                           query: str,
                           document_ids: Optional[List[str]] = None,
                           top_k: int = 5,
                           vector_weight: float = 0.7,
                           keyword_weight: float = 0.3) -> SearchResponse:
        """POST /v1/search/hybrid - Combined semantic + keyword search.
        
        Better recall for rare terms while maintaining semantic understanding.
        
        Args:
            query: Search query
            document_ids: Optional document filter
            top_k: Result count
            vector_weight: Semantic search importance (0.0-1.0)
            keyword_weight: Keyword search importance (0.0-1.0)
            
        Returns:
            Hybrid search results
        """
        pass
    
    # ==================== RAG CHAT ENDPOINTS ====================
    
    async def chat_completions_rag(self, request: ChatRAGRequest) -> ChatResponse:
        """POST /v1/chat/completions/rag - Chat with RAG augmentation.
        
        Same as /v1/chat/completions but:
        1. Automatically searches documents for relevant context
        2. Injects context into system prompt
        3. Returns response with citations
        
        Request body (extends ChatRequest):
        {
          "model": "llama-3.2-3b",
          "messages": [...],
          "rag_options": {
            "enabled": true,
            "document_ids": ["optional-filter"],
            "top_k": 5,
            "citation_style": "inline" | "footnote" | "endnote"
          }
        }
        
        Response includes:
        - choices[].message.content: LLM response
        - rag_context: {
            "used_documents": [...],
            "chunks_retrieved": 5,
            "total_context_tokens": 1500
          }
        """
        pass
    
    async def chat_completions_rag_stream(self, 
                                         request: ChatRAGRequest) -> StreamingResponse:
        """POST /v1/chat/completions/rag (streaming) - RAG with streaming.
        
        Same as above but streams response tokens.
        Citations delivered in final chunk or as metadata during stream.
        """
        pass
    
    # ==================== KNOWLEDGE BASE ENDPOINTS ====================
    
    async def create_knowledge_base(self,
                                  name: str,
                                  description: Optional[str] = None) -> KnowledgeBaseResponse:
        """POST /v1/knowledge-bases - Create document collection.
        
        Organize documents into named collections for targeted search.
        
        Args:
            name: Collection name
            description: Optional description
            
        Returns:
            Knowledge base with id, name, document_count=0
        """
        pass
    
    async def add_to_knowledge_base(self,
                                  kb_id: str,
                                  document_ids: List[str]) -> UpdateResponse:
        """POST /v1/knowledge-bases/{kb_id}/documents - Add docs to collection.
        
        Associates documents with knowledge base for filtered search.
        """
        pass
    
    async def search_knowledge_base(self,
                                  kb_id: str,
                                  query: str,
                                  top_k: int = 5) -> SearchResponse:
        """POST /v1/knowledge-bases/{kb_id}/search - Search within collection.
        
        Limits semantic search to documents in this knowledge base.
        """
        pass
    
    # ==================== ADMIN/STATS ENDPOINTS ====================
    
    async def get_vector_db_stats(self) -> VectorDBStatsResponse:
        """GET /v1/admin/vector-db/stats - Get ChromaDB statistics.
        
        Returns:
            Stats: document_count, chunk_count, db_size_mb, 
                  embedding_model, average_chunk_size
        """
        pass
    
    async def optimize_vector_db(self) -> OptimizationResponse:
        """POST /v1/admin/vector-db/optimize - Run maintenance.
        
        Vacuums and reindexes for performance.
        
        Returns:
            Optimization metrics
        """
        pass
    
    async def export_vectors(self,
                            format: str = "chroma",
                            password: Optional[str] = None) -> ExportResponse:
        """POST /v1/admin/vector-db/export - Export for backup.
        
        Args:
            format: 'chroma', 'jsonl', 'hdf5'
            password: Optional encryption password
            
        Returns:
            Download URL or file path
        """
        pass
```

### 2.3 Extended 24/7 Agent Module (Premium Tier)

```python
class AgentSchedulerPremium(AgentScheduler):
    """Extended agent with file watch triggers.
    
    Inherits all Basic tier trigger types and adds file-based automation.
    """
    
    def create_file_watch_trigger(self,
                                 watch_config: FileWatchConfig) -> Trigger:
        """Create trigger that fires on file system events.
        
        Trigger types:
        - FILE_CREATED: New file in watched directory
        - FILE_MODIFIED: Existing file changed
        - FILE_DELETED: File removed
        - INDEXING_COMPLETE: Document finished indexing
        
        Args:
            watch_config: Directory path, file patterns, event types
            
        Example:
            watch_config = {
                "path": "/data/watch/invoices",
                "pattern": "*.pdf",
                "events": ["FILE_CREATED"],
                "recursive": True
            }
        
        Returns:
            Trigger object
        """
        pass
    
    def create_document_processed_trigger(self,
                                       document_filter: DocumentFilter) -> Trigger:
        """Create trigger that fires when documents are indexed.
        
        Args:
            document_filter: Match specific document types, tags, etc.
            
        Example workflow:
        1. User drops contract PDF in watch folder
        2. File watch trigger → indexing starts
        3. Document processed trigger → workflow fires
        4. Workflow: "Summarize this contract and email summary"
        """
        pass
```

---

## 3. Data Structure Design - Premium Extensions

### 3.1 Extended SQLite Schema

#### Table: documents (NEW)


| Field                  | Type             | Description                                                 | Constraints                |
| ---------------------- | ---------------- | ----------------------------------------------------------- | -------------------------- |
| id                     | TEXT PRIMARY KEY | UUID v4                                                     | Unique document identifier |
| filename               | TEXT             | Original file name                                          | NOT NULL                   |
| stored_filename        | TEXT             | Internal storage name (UUID)                                | NOT NULL                   |
| file_path              | TEXT             | Relative path in documents directory                        | NOT NULL                   |
| file_size              | INTEGER          | Size in bytes                                               | NOT NULL, > 0              |
| mime_type              | TEXT             | MIME type                                                   | NOT NULL                   |
| title                  | TEXT             | User-provided or auto-extracted title                       | Optional                   |
| description            | TEXT             | User description                                            | Optional                   |
| author                 | TEXT             | Document author metadata                                    | Optional                   |
| tags                   | JSON             | Array of string tags                                        | Optional, default []       |
| source_url             | TEXT             | Original URL if downloaded                                  | Optional                   |
| upload_timestamp       | TIMESTAMP        | When uploaded                                               | DEFAULT CURRENT_TIMESTAMP  |
| index_status           | TEXT             | 'pending', 'processing', 'indexed', 'failed', 'not_indexed' | DEFAULT 'pending'          |
| index_started_at       | TIMESTAMP        | When indexing began                                         | Optional                   |
| index_completed_at     | TIMESTAMP        | When indexing finished                                      | Optional                   |
| index_error_message    | TEXT             | Error details if failed                                     | Optional                   |
| total_chunks           | INTEGER          | Number of vector chunks created                             | DEFAULT 0                  |
| total_tokens           | INTEGER          | Total tokens extracted                                      | DEFAULT 0                  |
| extracted_text_preview | TEXT             | First 1000 chars of extracted text                          | Optional                   |
| metadata_json          | JSON             | Additional metadata (OCR confidence, etc.)                  | Optional                   |
| archived               | BOOLEAN          | Soft delete flag                                            | DEFAULT FALSE              |


#### Table: knowledge_bases (NEW)


| Field          | Type             | Description               | Constraints               |
| -------------- | ---------------- | ------------------------- | ------------------------- |
| id             | TEXT PRIMARY KEY | UUID v4                   | Unique KB identifier      |
| name           | TEXT             | Human-readable name       | NOT NULL, UNIQUE          |
| description    | TEXT             | Description               | Optional                  |
| created_at     | TIMESTAMP        | Creation time             | DEFAULT CURRENT_TIMESTAMP |
| updated_at     | TIMESTAMP        | Last modified             | AUTO UPDATE               |
| document_count | INTEGER          | Cached count of documents | DEFAULT 0                 |
| archived       | BOOLEAN          | Soft delete               | DEFAULT FALSE             |


#### Table: knowledge_base_documents (NEW - Junction)


| Field       | Type                 | Description      | Constraints                             |
| ----------- | -------------------- | ---------------- | --------------------------------------- |
| kb_id       | TEXT FK              | Knowledge base   | → knowledge_bases(id) ON DELETE CASCADE |
| document_id | TEXT FK              | Document         | → documents(id) ON DELETE CASCADE       |
| added_at    | TIMESTAMP            | When added to KB | DEFAULT CURRENT_TIMESTAMP               |
| PRIMARY KEY | (kb_id, document_id) | Composite PK     |                                         |


### 3.2 ChromaDB Schema

**Collection: document_chunks**


| Field              | Type         | Description                              | Indexed        |
| ------------------ | ------------ | ---------------------------------------- | -------------- |
| id                 | TEXT         | Chunk ID: `{document_id}_{chunk_index}`  | PRIMARY        |
| document_id        | TEXT         | Parent document UUID                     | METADATA INDEX |
| chunk_index        | INTEGER      | Position in document (0, 1, 2...)        | METADATA       |
| text               | TEXT         | Chunk text content                       | STORED         |
| embedding          | FLOAT32[384] | Vector embedding (all-MiniLM-L6-v2)      | VECTOR INDEX   |
| metadata           | JSON         | {page, section, token_count, char_count} | METADATA       |
| knowledge_base_ids | JSON         | Array of KB IDs this chunk belongs to    | METADATA INDEX |
| created_at         | TIMESTAMP    | When indexed                             | METADATA       |


**Collection: query_cache (Optional optimization)**


| Field           | Type         | Description            |
| --------------- | ------------ | ---------------------- |
| query_hash      | TEXT         | Hash of query string   |
| query_embedding | FLOAT32[384] | Cached query embedding |
| results         | JSON         | Cached search results  |
| timestamp       | TIMESTAMP    | When cached            |
| hit_count       | INTEGER      | Times reused           |


### 3.3 Premium Data Models

```python
from dataclasses import dataclass
from typing import Dict, List, Optional, Any, Literal
from datetime import datetime
from enum import Enum

# ==================== DOCUMENT MODELS ====================

class IndexStatus(Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    INDEXED = "indexed"
    FAILED = "failed"
    NOT_INDEXED = "not_indexed"

class ChunkStrategy(Enum):
    FIXED = "fixed"           # Fixed token count chunks
    RECURSIVE = "recursive"   # Recursive text splitting (paragraph-aware)
    SEMANTIC = "semantic"     # Semantic paragraph boundaries

@dataclass
class DocumentMetadata:
    title: Optional[str] = None
    description: Optional[str] = None
    author: Optional[str] = None
    tags: List[str] = None
    source_url: Optional[str] = None
    custom_fields: Dict[str, Any] = None

@dataclass
class Document:
    id: str
    filename: str
    stored_filename: str
    file_path: str
    file_size: int
    mime_type: str
    metadata: DocumentMetadata
    upload_timestamp: datetime
    index_status: IndexStatus
    index_started_at: Optional[datetime]
    index_completed_at: Optional[datetime]
    index_error_message: Optional[str]
    total_chunks: int
    total_tokens: int
    extracted_text_preview: Optional[str]
    archived: bool = False

@dataclass
class DocumentChunk:
    id: str  # {document_id}_{chunk_index}
    document_id: str
    chunk_index: int
    text: str
    embedding: Optional[List[float]]  # None if not yet embedded
    page_number: Optional[int]
    section_title: Optional[str]
    token_count: int
    char_count: int
    knowledge_base_ids: List[str]
    created_at: datetime

@dataclass
class SearchResult:
    chunk_id: str
    document_id: str
    document_title: str
    document_filename: str
    text: str
    surrounding_context: str  # Text before and after for context
    similarity_score: float
    page_number: Optional[int]
    section_title: Optional[str]
    citation: str  # Formatted citation
    knowledge_base_ids: List[str]

@dataclass
class RAGContext:
    context_string: str  # Formatted for LLM prompt
    citations: List[Dict[str, Any]]  # Structured citation info
    chunks_used: int
    total_tokens: int
    has_results: bool
    query_embedding_time_ms: int
    search_time_ms: int

# ==================== KNOWLEDGE BASE MODELS ====================

@dataclass
class KnowledgeBase:
    id: str
    name: str
    description: Optional[str]
    created_at: datetime
    updated_at: datetime
    document_count: int
    documents: Optional[List[str]] = None  # Document IDs

# ==================== INDEXING MODELS ====================

@dataclass
class IndexingResult:
    success: bool
    document_id: str
    chunks_created: int
    tokens_extracted: int
    processing_time_ms: int
    error_message: Optional[str]
    warnings: List[str]  # Non-fatal issues (OCR low confidence, etc.)

@dataclass
class IndexingProgress:
    document_id: str
    stage: Literal["queued", "loading", "ocr", "chunking", "embedding", "storing", "complete", "failed"]
    percent_complete: float
    chunks_completed: int
    chunks_total: Optional[int]
    estimated_time_remaining_sec: Optional[int]
    current_operation: str
    last_updated: datetime

@dataclass
class BatchIndexingResult:
    job_id: str
    total_documents: int
    queued_documents: int
    processing_documents: int
    completed_documents: int
    failed_documents: int
    queue_position: int
    estimated_start_time: Optional[datetime]
    estimated_completion_time: Optional[datetime]

# ==================== API REQUEST/RESPONSE MODELS ====================

@dataclass
class FileUploadResponse:
    id: str
    filename: str
    status: IndexStatus
    size_bytes: int
    mime_type: str
    title: Optional[str]
    upload_timestamp: datetime
    index_job_id: Optional[str]

@dataclass
class SearchResponse:
    query: str
    results: List[SearchResult]
    total_found: int
    returned_count: int
    query_embedding_time_ms: int
    search_time_ms: int
    total_time_ms: int

@dataclass
class ChatRAGRequest:
    model: str
    messages: List[Message]  # Inherited from Basic
    rag_options: RAGOptions
    stream: bool = False
    temperature: float = 0.7
    max_tokens: Optional[int] = None

@dataclass
class RAGOptions:
    enabled: bool = True
    document_ids: Optional[List[str]] = None  # Filter to specific docs
    knowledge_base_ids: Optional[List[str]] = None  # Filter to KBs
    top_k: int = 5
    min_similarity: float = 0.7
    max_context_tokens: int = 2000
    citation_style: Literal["inline", "footnote", "endnote", "none"] = "inline"
    include_citations: bool = True

@dataclass
class VectorDBStats:
    document_count: int
    chunk_count: int
    db_size_mb: float
    embedding_model: str
    embedding_dimensions: int
    average_chunk_size_tokens: float
    last_indexed_timestamp: Optional[datetime]
    index_health: Literal["healthy", "degraded", "critical"]
```

### 3.4 Configuration Schema - Premium Additions

```yaml
# Extended from Basic tier configuration

# RAG & Document settings (PREMIUM ONLY)
rag:
  enabled: true
  embedding_model: "sentence-transformers/all-MiniLM-L6-v2"
  embedding_dimensions: 384
  embedding_device: "cpu"  # or "cuda" if available
  
  # Chunking settings
  default_chunk_strategy: "recursive"
  default_chunk_size: 512
  default_chunk_overlap: 50
  max_chunk_size: 1024
  min_chunk_size: 128
  
  # Search settings
  default_top_k: 5
  max_top_k: 20
  default_min_similarity: 0.7
  enable_hybrid_search: true
  keyword_weight: 0.3
  vector_weight: 0.7
  
  # Context assembly
  max_context_tokens: 2000
  max_chunks_per_query: 10
  include_chunk_surrounding: true  # Include text before/after match
  surrounding_chars: 100
  
  # Citation settings
  default_citation_style: "inline"
  citation_formats:
    inline: "[{index}]"
    footnote: "[^{index}]"
    endnote: "[{index}]"
  
  # Query cache (optional optimization)
  enable_query_cache: true
  query_cache_ttl_minutes: 60
  max_cached_queries: 1000

# OCR settings (PREMIUM ONLY)
ocr:
  engine: "tesseract"
  tesseract_path: "/usr/bin/tesseract"
  language: "eng"  # Default OCR language
  additional_languages: []  # e.g., ["fra", "deu"] for French, German
  
  # PDF processing
  pdf_dpi: 300
  pdf_extract_images: true
  pdf_extract_tables: false  # Requires table detection model
  
  # Image preprocessing
  image_preprocess: true
  image_deskew: true
  image_contrast_enhance: true
  
  # Performance
  max_pages_per_minute: 60
  ocr_timeout_sec: 300
  
  # Confidence thresholds
  min_confidence_threshold: 60  # 0-100, skip low-confidence text

# Document storage (PREMIUM ONLY)
documents:
  storage_path: "/data/documents"
  max_file_size_mb: 50
  max_total_storage_gb: 100
  allowed_mime_types:
    - "application/pdf"
    - "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    - "text/plain"
    - "text/markdown"
    - "image/png"
    - "image/jpeg"
    - "image/tiff"
  
  # Virus scanning (optional security)
  enable_virus_scan: false
  virus_scan_command: "clamscan --no-summary --infected"
  
  # Backup
  backup_original_files: true
  backup_path: "/data/backups/documents"
  backup_retention_days: 30

# ChromaDB settings (PREMIUM ONLY)
chromadb:
  persist_directory: "/data/chroma"
  anonymized_telemetry: false
  
  # Performance
  sqlite_cache_size: 1000000  # 1GB cache
  sqlite_page_size: 4096
  
  # Optimization
  auto_vacuum: true
  vacuum_interval_hours: 24
  vacuum_threshold_gb: 1.0  # Vacuum if > 1GB reclaimable
  
  # Collection settings
  collection_name: "document_chunks"
  distance_metric: "cosine"  # or "l2", "ip"
  
  # HNSW index (for approximate nearest neighbor search)
  hnsw_space: "cosine"
  hnsw_construction_ef: 128
  hnsw_search_ef: 64
  hnsw_M: 16
```

---

## 4. Deliverable Specifications - Premium Extensions

### 4.1 PWA Interface - Document & RAG Features

#### 4.1.1 Document Management UI

**Required Sections Added**:

- **Document Upload Zone**: 
  - Drag-and-drop area with visual feedback
  - File picker for traditional upload
  - Progress bars for multiple files
  - Thumbnails for image documents
- **Document Library**:
  - Grid/list view toggle
  - Sort by date, name, size, indexing status
  - Filter by status (indexed, pending, failed), tags
  - Search by filename or metadata
  - Bulk operations (delete, reindex, add to KB)
- **Document Preview**:
  - PDF viewer with page navigation
  - Image viewer with zoom
  - Text preview for extracted content
  - Metadata sidebar (title, tags, indexing status)
  - Reindex button with strategy selector
- **Knowledge Base Manager**:
  - Create/edit/delete knowledge bases
  - Drag documents into KBs
  - KB-specific search interface

#### 4.1.2 RAG Chat Interface Extensions

**Chat UI Additions**:

- **RAG Toggle**: Enable/disable RAG for current conversation
- **Document Selector**: Multi-select which documents to search
- **Knowledge Base Selector**: Dropdown to limit search to KB
- **Citation Display**: 
  - Inline citations: "This is a fact [1]"
  - Clickable citation opens source document at page
  - Citation panel showing all sources used
  - Export citations as bibliography
- **Source Highlighting**: 
  - When clicking citation, show exact text in document
  - Side-by-side view: chat on left, source document on right
  - Sync scroll between citation and document view
- **Search Preview**:
  - Before sending query, show what documents will be searched
  - Preview top matching chunks
  - Adjust search parameters (top_k, similarity threshold)

#### 4.1.3 File Watch & Agent UI

- **Watch Folders**: Configure directories to auto-monitor
- **Indexing Queue**: View current indexing jobs
- **Agent Triggers**: Create file-based automation rules
- **Notification Center**: Alerts for indexing complete, errors, etc.

#### 4.1.4 Implementation Example - Document Upload

```html
<!-- Document Upload Component -->
<div id="document-uploader" class="upload-zone">
  <div class="drop-area" @dragover.prevent @drop="handleDrop">
    <div class="upload-icon">📄</div>
    <p>Drag & drop documents here</p>
    <p class="hint">or click to browse (PDF, DOCX, images, max 50MB)</p>
    <input type="file" multiple @change="handleFileSelect" 
           accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.tiff">
  </div>
  
  <!-- Upload Queue -->
  <div class="upload-queue" v-if="uploads.length > 0">
    <div v-for="upload in uploads" :key="upload.id" class="upload-item">
      <div class="file-info">
        <span class="filename">{{ upload.filename }}</span>
        <span class="size">{{ formatSize(upload.size) }}</span>
      </div>
      <div class="progress-bar">
        <div class="progress" :style="{width: upload.progress + '%'}"></div>
      </div>
      <div class="status">
        <span v-if="upload.status === 'uploading'">Uploading...</span>
        <span v-if="upload.status === 'processing'">Indexing...</span>
        <span v-if="upload.status === 'complete'" class="success">✓ Indexed</span>
        <span v-if="upload.status === 'error'" class="error">✗ Failed</span>
      </div>
    </div>
  </div>
</div>
```

```javascript
// Document API Client
class DocumentAPI {
  constructor(baseURL) {
    this.baseURL = baseURL;
  }
  
  async uploadFile(file, metadata = {}) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', metadata.title || file.name);
    formData.append('description', metadata.description || '');
    formData.append('tags', JSON.stringify(metadata.tags || []));
    formData.append('auto_index', 'true');
    
    const response = await fetch(`${this.baseURL}/v1/files`, {
      method: 'POST',
      body: formData
    });
    return response.json();
  }
  
  async searchDocuments(query, options = {}) {
    const params = new URLSearchParams({
      query,
      top_k: options.top_k || 5,
      min_score: options.min_score || 0.7
    });
    
    const response = await fetch(
      `${this.baseURL}/v1/search?${params}`
    );
    return response.json();
  }
  
  async chatWithRAG(messages, ragOptions) {
    const response = await fetch(`${this.baseURL}/v1/chat/completions/rag`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama-3.2-3b',
        messages,
        rag_options: {
          enabled: true,
          document_ids: ragOptions.documentIds,
          top_k: ragOptions.topK || 5,
          citation_style: 'inline'
        },
        stream: true
      })
    });
    
    // Handle streaming response
    const reader = response.body.getReader();
    return this.parseRAGStream(reader);
  }
  
  async parseRAGStream(reader) {
    const decoder = new TextDecoder();
    let citations = [];
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value);
      const lines = chunk.split('\n');
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6));
          
          // Yield text content
          if (data.choices[0].delta.content) {
            yield { type: 'text', content: data.choices[0].delta.content };
          }
          
          // Capture citations from final chunk
          if (data.rag_context) {
            citations = data.rag_context.used_documents;
          }
        }
      }
    }
    
    yield { type: 'citations', citations };
  }
}
```

### 4.2 API Response Formats - Premium

#### Document Upload Response

```json
{
  "id": "doc_abc123xyz",
  "filename": "contract_draft_v2.pdf",
  "status": "indexing",
  "size_bytes": 2457600,
  "mime_type": "application/pdf",
  "title": "Contract Draft V2",
  "upload_timestamp": "2024-06-20T14:32:18Z",
  "index_job_id": "idx_789def456"
}
```

#### Search Response

```json
{
  "query": "What are the payment terms in the vendor contract?",
  "results": [
    {
      "chunk_id": "doc_abc123xyz_12",
      "document_id": "doc_abc123xyz",
      "document_title": "Vendor Contract 2024",
      "document_filename": "contract_draft_v2.pdf",
      "text": "Payment shall be made within 30 days of invoice receipt...",
      "surrounding_context": "...terms and conditions. Payment shall be made within 30 days of invoice receipt. Late payments subject to...",
      "similarity_score": 0.89,
      "page_number": 5,
      "section_title": "Section 4: Payment Terms",
      "citation": "[1] Vendor Contract 2024, p.5"
    },
    {
      "chunk_id": "doc_def456uvw_8",
      "document_id": "doc_def456uvw",
      "document_title": "Payment Policy",
      "document_filename": "payment_policy.pdf",
      "text": "Net 30 payment terms apply to all vendor invoices...",
      "similarity_score": 0.85,
      "page_number": 2,
      "citation": "[2] Payment Policy, p.2"
    }
  ],
  "total_found": 23,
  "returned_count": 5,
  "query_embedding_time_ms": 45,
  "search_time_ms": 123,
  "total_time_ms": 168
}
```

#### RAG Chat Response

```json
{
  "id": "chatcmpl-rag789",
  "object": "chat.completion",
  "created": 1718893918,
  "model": "llama-3.2-3b",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "According to the vendor contract, payment terms are Net 30 [1]. The policy document also confirms that all vendor invoices must be paid within 30 days of receipt [2]. Additionally, late payments may incur a 2% fee per month [1]."
      },
      "finish_reason": "stop"
    }
  ],
  "rag_context": {
    "used_documents": [
      {
        "chunk_id": "doc_abc123xyz_12",
        "document_id": "doc_abc123xyz",
        "document_title": "Vendor Contract 2024",
        "similarity_score": 0.89,
        "page_number": 5
      },
      {
        "chunk_id": "doc_def456uvw_8",
        "document_id": "doc_def456uvw", 
        "document_title": "Payment Policy",
        "similarity_score": 0.85,
        "page_number": 2
      }
    ],
    "chunks_retrieved": 5,
    "chunks_used": 2,
    "total_context_tokens": 850,
    "query_embedding_time_ms": 45,
    "search_time_ms": 123
  },
  "usage": {
    "prompt_tokens": 1250,
    "completion_tokens": 85,
    "total_tokens": 1335
  }
}
```

### 4.3 Skill File - Document Tools Example

```markdown
# Skill: Document Knowledge Base

## Metadata
- **ID**: document-kb
- **Name**: Document Knowledge Base
- **Version**: 1.0.0
- **Author**: Private AI Team
- **Description**: Query and search through uploaded documents using semantic search
- **Category**: productivity
- **Permissions**: ["documents.read", "documents.search", "rag.query"]
- **Tier**: premium  # Only available in Premium/Enterprise

## Configuration
```json
{
  "default_top_k": {
    "type": "integer",
    "description": "Number of document chunks to retrieve",
    "default": 5,
    "min": 1,
    "max": 20
  },
  "citation_style": {
    "type": "string",
    "description": "How to format citations",
    "enum": ["inline", "footnote", "endnote"],
    "default": "inline"
  }
}
```

## Tools

### search_documents

Search through all uploaded documents using natural language.

**Parameters**:

```json
{
  "query": {
    "type": "string",
    "description": "Natural language search query",
    "required": true
  },
  "document_ids": {
    "type": "array",
    "items": {"type": "string"},
    "description": "Optional: limit search to specific documents",
    "required": false
  },
  "knowledge_base": {
    "type": "string",
    "description": "Optional: search within a specific knowledge base",
    "required": false
  },
  "top_k": {
    "type": "integer",
    "description": "Number of results to return",
    "default": 5,
    "required": false
  }
}
```

**Returns**:

```json
{
  "results": [
    {
      "text": "Matching text excerpt",
      "document": "Document title",
      "page": 5,
      "citation": "[1]",
      "confidence": 0.89
    }
  ],
  "total_found": 12,
  "query_time_ms": 145
}
```

### query_with_rag

Ask a question and get an answer based on document content with citations.

**Parameters**:

```json
{
  "question": {
    "type": "string",
    "description": "Question to answer using documents",
    "required": true
  },
  "document_filter": {
    "type": "object",
    "description": "Optional filters for which documents to search",
    "properties": {
      "document_ids": {"type": "array", "items": "string"},
      "knowledge_base_ids": {"type": "array", "items": "string"},
      "tags": {"type": "array", "items": "string"}
    },
    "required": false
  }
}
```

**Returns**:

```json
{
  "answer": "Detailed answer based on documents with citations [1][2]",
  "citations": [
    {
      "number": 1,
      "document": "Source Document Name",
      "page": 3,
      "excerpt": "Original text excerpt"
    }
  ],
  "confidence": "high",
  "sources_count": 3
}
```

### list_documents

List all uploaded documents with their indexing status.

**Parameters**:

```json
{
  "status": {
    "type": "string",
    "enum": ["all", "indexed", "pending", "failed"],
    "default": "all",
    "required": false
  },
  "limit": {
    "type": "integer",
    "default": 50,
    "max": 200,
    "required": false
  }
}
```

**Returns**:

```json
{
  "documents": [
    {
      "id": "doc_abc123",
      "title": "Contract Draft",
      "filename": "contract.pdf",
      "status": "indexed",
      "chunks": 45,
      "uploaded": "2024-06-20T14:32:18Z"
    }
  ],
  "total": 127
}
```

## Prompts

### document_assistant

You are a helpful document assistant. When answering questions:

1. Use the search_documents tool to find relevant information
2. Cite your sources using [1], [2] format
3. If information is not in documents, say so clearly
4. Be precise - quote exact text when possible

Always base your answers on the uploaded documents, not general knowledge.

## Examples

### User: "What does the contract say about termination?"

**Tool Call**: search_documents with query="contract termination clause conditions"

**Tool Result**: Returns 3 relevant chunks from contract.pdf

**Response**: "According to the contract, termination requires 30 days written notice [1]. 
Either party may terminate for cause immediately if the other party breaches material 
terms [2]. Upon termination, all confidential information must be returned [3]."

```

---

## 5. Migration Path from Basic to Premium

### 5.1 Data Migration

When upgrading from Basic to Premium tier:

1. **SQLite Migration**: 
   - Existing conversations and preferences preserved
   - New `documents` table created
   - New `knowledge_bases` table created

2. **ChromaDB Initialization**:
   - Empty vector database created at `/data/chroma`
   - No automatic indexing of existing files (Basic tier has no documents)

3. **Configuration Migration**:
   - Basic config keys preserved
   - New `rag`, `ocr`, `documents`, `chromadb` sections added
   - Default values populated

### 5.2 API Compatibility

- All Basic tier endpoints continue to work
- New endpoints available under `/v1/files`, `/v1/search`, `/v1/rag`
- `POST /v1/chat/completions` works without RAG (same as Basic)
- `POST /v1/chat/completions/rag` is Premium-only

### 5.3 PWA Upgrade

- PWA auto-updates from device when Premium tier detected
- New document UI components appear
- RAG toggle enabled in chat interface
- User guide updated with Premium features

---

## 6. Enterprise Extensions

### 6.1 Multi-Device Clustering

```python
class EnterpriseClusterManager:
    """For Enterprise tier: Federate multiple AI devices."""
    
    def create_cluster(self, device_ids: List[str]) -> Cluster:
        """Create cluster of devices for distributed RAG."""
        pass
    
    def federated_search(self, 
                        query: str,
                        cluster_id: str) -> FederatedSearchResult:
        """Search across multiple device vector databases."""
        pass
    
    def sync_knowledge_base(self,
                          kb_id: str,
                          target_devices: List[str]) -> SyncResult:
        """Replicate knowledge base to multiple devices."""
        pass
```

### 6.2 Audit & Compliance

```python
class AuditLogger:
    """Enterprise audit logging for compliance."""
    
    def log_document_access(self,
                          document_id: str,
                          user_id: str,
                          action: str) -> None:
        """Log who accessed what documents when."""
        pass
    
    def log_query(self,
                 query: str,
                 user_id: str,
                 documents_searched: List[str]) -> None:
        """Log search queries for audit trail."""
        pass
    
    def export_audit_log(self,
                        start_date: datetime,
                        end_date: datetime) -> AuditExport:
        """Export audit logs for compliance review."""
        pass
```

### 6.3 SIEM Integration

```yaml
# Enterprise configuration additions
enterprise:
  siem:
    enabled: true
    endpoint: "https://siem.company.com/api/events"
    api_key: "${SIEM_API_KEY}"
    events:
      - document_uploaded
      - document_deleted
      - query_executed
      - model_switched
      - skill_installed
    
  audit:
    retention_days: 2555  # 7 years for compliance
    encryption: true
    tamper_detection: true
    
  rbac:
    enabled: true
    roles:
      - admin
      - user
      - auditor
      - readonly
```

---

## 7. Deliverable Completeness Checklist - Premium

- **Extended Architecture**: Document pipeline, ChromaDB integration diagrammed
- **Premium Module Interfaces**: DataLayerPremium, APIServerPremium defined
- **RAG Pipeline**: OCR → Chunking → Embedding → Vector Store → Search documented
- **Database Schema**: documents, knowledge_bases, ChromaDB collections specified
- **Data Models**: Document, DocumentChunk, SearchResult, RAGContext defined
- **API Endpoints**: File upload, indexing, search, RAG chat specified
- **PWA Extensions**: Document UI, RAG search, citation viewer specified
- **Configuration**: rag, ocr, documents, chromadb settings documented
- **Skill Example**: Document knowledge base skill with tools
- **Migration Path**: Basic → Premium upgrade process documented
- **Enterprise Features**: Clustering, audit, SIEM integration outlined

---

## 8. Items to Confirm - Premium Tier

### RAG Implementation Decisions

1. **Embedding Model**: all-MiniLM-L6-v2 (fast, 384d) vs larger model (better quality)?
2. **Chunking Strategy**: Default to recursive splitting? Allow user per-document override?
3. **OCR Languages**: Bundle English only? Include major language packs (+500MB)?
4. **Vector Search**: Pure similarity or hybrid (keyword + semantic) by default?
5. **Citation Format**: Inline [1], footnotes, or expandable cards?

### Document Storage Decisions

1. **File Size Limit**: 50MB sufficient? Need 100MB for large PDFs?
2. **Storage Quota**: Per-user or shared pool? Auto-eviction policy?
3. **Virus Scanning**: ClamAV integration? Significant performance impact.
4. **Backup Strategy**: Document files + vectors or just metadata?
5. **Versioning**: Keep previous versions when re-indexing?

### Enterprise Decisions

1. **Clustering Protocol**: Custom protocol or standard (federated learning, Raft)?
2. **Sync Frequency**: Real-time or scheduled batch for multi-device KB sync?
3. **Audit Detail**: Log full query text or hashed anonymized?
4. **Compliance Standards**: HIPAA, SOC2, GDPR - which require built-in support?
5. **SSO Integration**: LDAP, SAML, OIDC for enterprise auth?

---

*Document generated: April 6, 2026*
*Based on: 03_Architecture_Design_Document_BASIC.md*
*Scope: Premium/Enterprise tier with RAG capabilities*