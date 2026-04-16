# Architecture Design Document - BASIC TIER

> **Scope**: This architecture covers the Basic tier product (chat, voice, vision) without RAG/document capabilities.
>
> **For RAG/Enterprise features, see separate Premium Architecture Document**

## 1. System Architecture

### 1.1 High-Level Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         PRIVATE AI DEVICE (Edge Computer)                        │
├─────────────────────────────────────────────────────────────────────────────────┤
│                                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌─────────────┐│
│  │   Hardware   │    │   OS/Kernel  │    │  AI Runtime  │    │    API      ││
│  │    Layer     │◄──►│   (Linux)    │◄──►│  (llama.cpp) │◄──►│   Server    ││
│  │              │    │              │    │              │    │  (FastAPI)  ││
│  └──────────────┘    └──────────────┘    └──────────────┘    └──────┬──────┘│
│                                                                       │        │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐             │        │
│  │   Voice      │    │   Skills     │    │   Data       │             │        │
│  │   Engine     │◄──►│   System     │◄──►│   Layer      │◄────────────┘        │
│  │(Whisper/    │    │  (MCP +      │    │(SQLite/      │                      │
│  │  Piper)     │    │   Markdown)  │    │  Chroma)    │                      │
│  └──────────────┘    └──────────────┘    └──────────────┘                      │
│                                                                       │        │
│  ┌──────────────┐    ┌──────────────┐                                │        │
│  │   24/7 Agent │    │   PWA        │◄─────────────────────────────────┘        │
│  │   Scheduler  │    │   Server     │ (Serves Web App to User Devices)       │
│  │              │    │              │                                       │
│  └──────────────┘    └──────────────┘                                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
                                    │
                                    │ WiFi / Bluetooth / USB
                                    ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER DEVICES (Client Side)                         │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐          │
│  │   PWA Companion  │  │  Native Apps     │  │   API Clients    │          │
│  │   (Browser)      │  │  (Optional)      │  │  (Developer)     │          │
│  │                  │  │                  │  │                  │          │
│  │ • Chat UI        │  │ • Background     │  │ • Custom Apps    │          │
│  │ • Voice Input    │  │   voice wake     │  │ • IDE Extensions │          │
│  │ • Document       │  │ • Richer         │  │ • Automation     │          │
│  │   Upload         │  │   integrations   │  │   Scripts        │          │
│  └──────────────────┘  └──────────────────┘  └──────────────────┘          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Module Breakdown


| Module             | Responsibility                                 | Key Components                                          |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------- |
| **Hardware Layer** | Physical interfaces, sensors, power management | CM5 board, LED controller, battery manager, audio codec |
| **OS/Kernel**      | System services, drivers, security sandbox     | Alpine Linux, systemd, network manager, firewall        |
| **AI Runtime**     | Model loading, inference, quantization         | llama.cpp server, model manager, GGUF loader            |
| **Voice Engine**   | Speech-to-text, text-to-speech                 | whisper.cpp, Piper TTS, audio pipeline                  |
| **API Server**     | REST/WebSocket endpoints, authentication       | FastAPI, OpenAI-compatible routes, rate limiting        |
| **Skills System**  | MCP server, skill discovery, tool execution    | MCP protocol handler, skill registry, tool sandbox      |
| **24/7 Agent**     | Scheduled tasks, triggers, automation          | Cron-like scheduler, trigger engine, action executor    |
| **Data Layer**     | Persistence, vector search, document storage   | SQLite, ChromaDB, filesystem abstraction                |
| **PWA Server**     | Static file serving, hot reload, caching       | nginx/uvicorn, PWA manifest, service worker             |


### 1.3 Module Interactions

```
User Input Flow:
  Voice Input → Voice Engine → API Server → AI Runtime → Response
                                      ↓
                                Skills System (if tools needed)
                                      ↓
                                Data Layer (RAG, memory)

User Document Flow:
  PWA Upload → API Server → Data Layer (OCR) → ChromaDB → AI Runtime

Agent Autonomous Flow:
  24/7 Agent Scheduler → Trigger Event → Skills System → Data Layer → AI Runtime → Action
```

---

## 2. Module Interface Definitions

### 2.1 Hardware Layer Module

```python
class HardwareController:
    """Manages physical hardware interfaces: LEDs, button, battery, audio I/O."""
    
    def __init__(self, config: HardwareConfig) -> None:
        """Initialize hardware with configuration.
        
        Args:
            config: Hardware configuration including GPIO pins, LED patterns, etc.
        """
        pass
    
    def set_led_status(self, led: LedType, pattern: LedPattern, 
                       duration_ms: Optional[int] = None) -> None:
        """Set LED status pattern.
        
        Args:
            led: Which LED (POWER, CONNECTIVITY, ACTIVITY)
            pattern: Pattern type (SOLID, BLINK_SLOW, BLINK_FAST, PULSE)
            duration_ms: Optional duration, None = indefinite
        """
        pass
    
    def read_button_state(self) -> ButtonState:
        """Read current button state.
        
        Returns:
            Current state (IDLE, PRESSED, LONG_PRESS, DOUBLE_PRESS)
        """
        pass
    
    def get_battery_status(self) -> BatteryStatus:
        """Get current battery status.
        
        Returns:
            Battery level (0-100), charging state, estimated time remaining
        """
        pass
    
    def enter_sleep_mode(self, sleep_level: SleepLevel) -> None:
        """Enter low-power sleep mode.
        
        Args:
            sleep_level: LIGHT (RAM preserved), DEEP (hibernate to disk)
        """
        pass
    
    def wake_from_sleep(self) -> WakeResult:
        """Wake from sleep mode.
        
        Returns:
            Success status and wake reason (BUTTON, TIMER, NETWORK, VOICE)
        """
        pass
```

### 2.2 AI Runtime Module

```python
class ModelManager:
    """Manages AI model loading, inference, and lifecycle."""
    
    def __init__(self, model_path: Path, max_memory_gb: float) -> None:
        """Initialize model manager.
        
        Args:
            model_path: Directory containing GGUF models
            max_memory_gb: Maximum RAM for model caching
        """
        pass
    
    def load_model(self, model_id: str, 
                   quantization: str = "Q4_K_M") -> LoadResult:
        """Load a model into memory.
        
        Args:
            model_id: Model identifier (e.g., "llama-3.2-3b")
            quantization: Quantization level (Q4_K_M, Q5_K_M, Q8_0)
        
        Returns:
            Load status, memory used, context size available
        """
        pass
    
    def unload_model(self, model_id: str) -> bool:
        """Unload a model to free memory.
        
        Args:
            model_id: Model to unload
            
        Returns:
            True if successfully unloaded
        """
        pass
    
    def generate(self, request: GenerationRequest) -> GenerationResult:
        """Generate text from a prompt.
        
        Args:
            request: Contains prompt, model_id, temperature, max_tokens, etc.
        
        Returns:
            Generated text, token count, timing stats
        """
        pass
    
    def generate_stream(self, request: GenerationRequest) -> Iterator[TokenChunk]:
        """Stream generated tokens as they're produced.
        
        Args:
            request: Generation request parameters
            
        Yields:
            Token chunks with text, finish reason, usage stats
        """
        pass
    
    def generate_with_vision(self, request: VisionRequest) -> GenerationResult:
        """Generate response from image + text prompt.
        
        Args:
            request: Contains image data (base64 or path), prompt, model_id
            
        Returns:
            Generated description/analysis of image
        """
        pass
    
    def list_available_models(self) -> List[ModelInfo]:
        """List all available models on device.
        
        Returns:
            List of model metadata (id, size, capabilities, quantization)
        """
        pass
    
    def switch_active_model(self, model_id: str, 
                            preserve_context: bool = False) -> SwitchResult:
        """Switch the currently active model.
        
        Args:
            model_id: New model to activate
            preserve_context: Whether to maintain conversation context
            
        Returns:
            Success status, any context that was preserved
        """
        pass
```

### 2.3 Voice Engine Module

```python
class VoiceEngine:
    """Handles speech-to-text (STT) and text-to-speech (TTS)."""
    
    def __init__(self, config: VoiceConfig, hardware: HardwareController) -> None:
        """Initialize voice engine.
        
        Args:
            config: Voice model paths, language settings, wake word
            hardware: Hardware controller for mic/speaker access
        """
        pass
    
    def start_listening(self, mode: ListenMode = ListenMode.PUSH_TO_TALK) -> None:
        """Start audio capture for voice input.
        
        Args:
            mode: PUSH_TO_TALK, WAKE_WORD, or CONTINUOUS
        """
        pass
    
    def stop_listening(self) -> None:
        """Stop audio capture."""
        pass
    
    def transcribe(self, audio_data: bytes, 
                   language: Optional[str] = None) -> TranscriptionResult:
        """Transcribe audio to text using Whisper.
        
        Args:
            audio_data: Raw audio bytes (WAV/PCM format)
            language: ISO language code (auto-detect if None)
            
        Returns:
            Transcribed text, confidence score, detected language
        """
        pass
    
    def transcribe_stream(self, audio_stream: Iterator[bytes]) -> Iterator[TranscriptionChunk]:
        """Stream transcription from ongoing audio input.
        
        Args:
            audio_stream: Iterator of audio chunks
            
        Yields:
            Partial transcriptions as they become available
        """
        pass
    
    def synthesize(self, text: str, voice_id: str = "default",
                   speed: float = 1.0) -> AudioResult:
        """Convert text to speech using Piper.
        
        Args:
            text: Text to speak
            voice_id: Voice model identifier
            speed: Speech rate multiplier (0.5-2.0)
            
        Returns:
            Audio data (WAV format), duration, sample rate
        """
        pass
    
    def synthesize_stream(self, text_chunks: Iterator[str], 
                          voice_id: str = "default") -> Iterator[AudioChunk]:
        """Stream TTS as text chunks arrive (for low-latency response).
        
        Args:
            text_chunks: Iterator of text segments
            voice_id: Voice model to use
            
        Yields:
            Audio chunks ready for playback
        """
        pass
    
    def detect_wake_word(self, audio_stream: Iterator[bytes], 
                         wake_word: str = "Hey AI") -> Iterator[WakeWordEvent]:
        """Continuously listen for wake word (always-on mode).
        
        Args:
            audio_stream: Continuous audio input
            wake_word: Phrase to detect
            
        Yields:
            Wake word detection events with timestamp
        """
        pass
    
    def list_voices(self) -> List[VoiceInfo]:
        """List available TTS voices.
        
        Returns:
            Voice metadata (id, language, gender, quality)
        """
        pass
```

### 2.4 API Server Module

```python
class APIServer:
    """FastAPI-based REST/WebSocket server with OpenAI-compatible endpoints."""
    
    def __init__(self, model_manager: ModelManager, 
                 voice_engine: VoiceEngine,
                 skill_system: SkillsSystem,
                 data_layer: DataLayer,
                 config: APIConfig) -> None:
        """Initialize API server with dependencies.
        
        Args:
            model_manager: AI runtime for inference
            voice_engine: Voice processing
            skill_system: MCP skills and tools
            data_layer: Data persistence
            config: API configuration (host, port, auth)
        """
        pass
    
    # OpenAI-compatible endpoints
    
    async def chat_completions(self, request: ChatRequest) -> ChatResponse:
        """POST /v1/chat/completions - OpenAI compatible chat endpoint.
        
        Args:
            request: OpenAI format request with messages, model, temperature, etc.
            
        Returns:
            ChatResponse with choices, usage stats
        """
        pass
    
    async def chat_completions_stream(self, request: ChatRequest) -> StreamingResponse:
        """POST /v1/chat/completions with streaming response.
        
        Args:
            request: Chat request with stream=true
            
        Returns:
            SSE stream of ChatCompletionChunk objects
        """
        pass
    
    async def list_models(self) -> ModelsResponse:
        """GET /v1/models - List available models.
        
        Returns:
            ModelsResponse with available models (OpenAI format)
        """
        pass
    
    async def create_embedding(self, request: EmbeddingRequest) -> EmbeddingResponse:
        """POST /v1/embeddings - Create text embeddings (if supported).
        
        Args:
            request: Text to embed
            
        Returns:
            Embedding vectors
        """
        pass
    
    # WebSocket endpoints
    
    async def websocket_chat(self, websocket: WebSocket) -> None:
        """WebSocket /ws/chat - Real-time bidirectional chat.
        
        Args:
            websocket: FastAPI WebSocket connection
            
        Handles:
            - Incoming messages
            - Streaming responses
            - Voice input/output binary frames
        """
        pass
    
    # Voice endpoints
    
    async def speech_to_text(self, audio_file: UploadFile,
                           language: Optional[str] = None) -> TranscriptionResponse:
        """POST /v1/audio/transcriptions - Whisper STT.
        
        Args:
            audio_file: Audio file upload
            language: Optional language hint
            
        Returns:
            TranscriptionResponse with text
        """
        pass
    
    async def text_to_speech(self, request: TTSRequest) -> FileResponse:
        """POST /v1/audio/speech - Piper TTS.
        
        Args:
            request: Text, voice, speed parameters
            
        Returns:
            Audio file (WAV/MP3)
        """
        pass
    
    # MCP/Skills endpoints
    
    async def mcp_initialize(self, request: MCPInitializeRequest) -> MCPResponse:
        """MCP protocol initialization - skill discovery.
        
        Args:
            request: Client capabilities, protocol version
            
        Returns:
            Server capabilities, available tools
        """
        pass
    
    async def mcp_tools_call(self, request: MCPToolsCallRequest) -> MCPResponse:
        """Execute MCP tool call.
        
        Args:
            request: Tool name, arguments
            
        Returns:
            Tool execution result
        """
        pass
    
    # Management endpoints
    
    async def get_status(self) -> StatusResponse:
        """GET /status - Device health and status.
        
        Returns:
            System status, battery, active model, temperature
        """
        pass
    
    async def switch_model(self, request: ModelSwitchRequest) -> ModelSwitchResponse:
        """POST /admin/models/switch - Change active model.
        
        Args:
            request: Target model_id
            
        Returns:
            Success/failure, reload time
        """
        pass
```

### 2.5 Skills System Module

```python
class SkillsSystem:
    """Manages MCP-based skills: discovery, loading, execution, sandboxing."""
    
    def __init__(self, skills_path: Path, 
                 sandbox_config: SandboxConfig,
                 data_layer: DataLayer) -> None:
        """Initialize skills system.
        
        Args:
            skills_path: Directory containing skill files
            sandbox_config: Security sandbox settings
            data_layer: Data access for skills
        """
        pass
    
    def discover_skills(self) -> List[SkillInfo]:
        """Scan skills directory and load all valid skills.
        
        Returns:
            List of discovered skills with metadata
        """
        pass
    
    def load_skill(self, skill_id: str) -> LoadedSkill:
        """Load a specific skill into memory.
        
        Args:
            skill_id: Skill identifier
            
        Returns:
            Loaded skill with parsed configuration
            
        Raises:
            SkillNotFoundError: If skill doesn't exist
            SkillValidationError: If skill is malformed
        """
        pass
    
    def unload_skill(self, skill_id: str) -> bool:
        """Unload a skill to free resources.
        
        Args:
            skill_id: Skill to unload
            
        Returns:
            True if successfully unloaded
        """
        pass
    
    def execute_tool(self, tool_name: str, 
                     arguments: Dict[str, Any],
                     context: ExecutionContext) -> ToolResult:
        """Execute a tool provided by a skill.
        
        Args:
            tool_name: Fully qualified tool name (skill_id.tool_name)
            arguments: Tool arguments from AI model
            context: Execution context (user, permissions, trace_id)
            
        Returns:
            Tool execution result for AI consumption
            
        Raises:
            ToolNotFoundError: Tool doesn't exist
            PermissionError: Tool requires permission not granted
            ExecutionError: Runtime error during execution
        """
        pass
    
    def get_available_tools(self, 
                           filter: Optional[ToolFilter] = None) -> List[ToolSchema]:
        """Get all available tools for function calling.
        
        Args:
            filter: Optional filter by skill, category, permission level
            
        Returns:
            Tool schemas in OpenAI function format
        """
        pass
    
    def install_skill(self, skill_package: Union[Path, BytesIO],
                     source: SkillSource) -> InstallResult:
        """Install a new skill from package or marketplace.
        
        Args:
            skill_package: Skill file or package
            source: ORIGINAL (file), MARKETPLACE (download), COMMUNITY (third-party)
            
        Returns:
            Install status, validation results
            
        Raises:
            SecurityError: Skill fails security validation
            ConflictError: Skill ID already exists
        """
        pass
    
    def uninstall_skill(self, skill_id: str, 
                       remove_data: bool = False) -> bool:
        """Remove an installed skill.
        
        Args:
            skill_id: Skill to remove
            remove_data: Whether to delete associated user data
            
        Returns:
            True if successfully removed
        """
        pass
    
    def validate_skill(self, skill_path: Path) -> ValidationReport:
        """Validate a skill before installation.
        
        Args:
            skill_path: Path to skill file/directory
            
        Returns:
            Validation report with errors, warnings, security analysis
        """
        pass
```

### 2.6 24/7 Agent Module

```python
class AgentScheduler:
    """Manages autonomous agent tasks, triggers, and scheduling."""
    
    def __init__(self, data_layer: DataLayer,
                 model_manager: ModelManager,
                 skills_system: SkillsSystem,
                 config: AgentConfig) -> None:
        """Initialize agent scheduler.
        
        Args:
            data_layer: For task persistence and data access
            model_manager: For AI inference in autonomous tasks
            skills_system: For tool execution
            config: Scheduling configuration
        """
        pass
    
    def create_trigger(self, trigger_config: TriggerConfig) -> Trigger:
        """Create a new trigger for autonomous execution.
        
        Trigger types:
        - SCHEDULE: Cron-like time-based (e.g., "0 8 * * *" for 8am daily)
        - FILE_WATCH: Watch directory for new/modified files
        - EVENT: React to system events (wifi_connect, battery_low, etc.)
        - WEBHOOK: HTTP callback (when online mode available)
        - IDLE: Execute when system has been idle for N minutes
        
        Args:
            trigger_config: Trigger type, parameters, conditions
            
        Returns:
            Trigger object with unique ID
        """
        pass
    
    def create_action(self, action_config: ActionConfig) -> Action:
        """Define an action to execute when trigger fires.
        
        Action types:
        - CHAT_PROMPT: Send prompt to AI, get response
        - TOOL_CALL: Execute skill tool
        - NOTIFICATION: Send notification to user (voice/display)
        - SCRIPT: Execute Python/Shell script
        - WEBHOOK: Call external API (if permitted and online)
        
        Args:
            action_config: Action type, parameters
            
        Returns:
            Action object with unique ID
        """
        pass
    
    def create_workflow(self, name: str, 
                       trigger: Trigger,
                       actions: List[Action],
                       conditions: Optional[List[Condition]] = None) -> Workflow:
        """Create a complete autonomous workflow.
        
        Example: "Morning Briefing"
        - Trigger: SCHEDULE at 8:00 AM
        - Actions: [Read calendar, Read emails, Summarize news, Speak summary]
        - Conditions: IF battery > 20%, IF not in DND mode
        
        Args:
            name: Human-readable workflow name
            trigger: When to execute
            actions: What to do (sequential)
            conditions: Optional guard conditions
            
        Returns:
            Workflow with execution history tracking
        """
        pass
    
    def enable_workflow(self, workflow_id: str) -> bool:
        """Activate a workflow for execution.
        
        Args:
            workflow_id: Workflow to enable
            
        Returns:
            True if enabled successfully
        """
        pass
    
    def disable_workflow(self, workflow_id: str) -> bool:
        """Deactivate a workflow.
        
        Args:
            workflow_id: Workflow to disable
            
        Returns:
            True if disabled successfully
        """
        pass
    
    def get_pending_tasks(self) -> List[ScheduledTask]:
        """Get all tasks scheduled for execution.
        
        Returns:
            List of upcoming tasks with timestamps
        """
        pass
    
    def execute_now(self, workflow_id: str) -> ExecutionResult:
        """Manually trigger a workflow immediately.
        
        Args:
            workflow_id: Workflow to execute
            
        Returns:
            Execution results, logs, timing
        """
        pass
    
    def get_execution_history(self, 
                             workflow_id: Optional[str] = None,
                             limit: int = 100) -> List[ExecutionRecord]:
        """Get historical execution records.
        
        Args:
            workflow_id: Filter by specific workflow, or all
            limit: Maximum records to return
            
        Returns:
            Execution history with success/failure status
        """
        pass
```

### 2.7 Data Layer Module (Basic Tier - No RAG)

```python
class DataLayer:
    """Manages data persistence: conversations, preferences, config.
    
    Note: This is the Basic tier implementation. Document/RAG features
    are available in the Premium tier with ChromaDB integration.
    """
    
    def __init__(self, db_path: Path,
                 config: DataConfig) -> None:
        """Initialize data layer.
        
        Args:
            db_path: Path to SQLite database
            config: Encryption, backup, retention settings
        """
        pass
    
    # Conversation management
    
    def create_conversation(self, metadata: ConversationMeta) -> Conversation:
        """Create a new conversation thread.
        
        Args:
            metadata: Title, model used, creation time, tags
            
        Returns:
            Conversation object with unique ID
        """
        pass
    
    def add_message(self, conversation_id: str, 
                   message: Message) -> Message:
        """Add a message to a conversation.
        
        Args:
            conversation_id: Target conversation
            message: Role (user/assistant/system), content, timestamp
            
        Returns:
            Stored message with ID
        """
        pass
    
    def get_conversation(self, conversation_id: str,
                        include_messages: bool = True) -> Conversation:
        """Retrieve a conversation by ID.
        
        Args:
            conversation_id: Conversation to retrieve
            include_messages: Whether to fetch all messages
            
        Returns:
            Conversation with metadata and messages
            
        Raises:
            NotFoundError: If conversation doesn't exist
        """
        pass
    
    def list_conversations(self, 
                          filter: Optional[ConversationFilter] = None,
                          limit: int = 100) -> List[ConversationSummary]:
        """List conversations with optional filtering.
        
        Args:
            filter: By date range, model, tags, search query
            limit: Maximum to return
            
        Returns:
            List of conversation summaries
        """
        pass
    
    def delete_conversation(self, conversation_id: str) -> bool:
        """Delete a conversation and all its messages.
        
        Args:
            conversation_id: Conversation to delete
            
        Returns:
            True if deleted successfully
        """
        pass
    
    # Note: Document and RAG management NOT included in Basic tier
    # These features require ChromaDB and are available in Premium tier only
    
    # User preferences and configuration
    
    def get_preference(self, key: str, 
                      default: Optional[Any] = None) -> Any:
        """Get a user preference value.
        
        Args:
            key: Preference key
            default: Default value if not set
            
        Returns:
            Stored preference value or default
        """
        pass
    
    def set_preference(self, key: str, value: Any) -> bool:
        """Set a user preference.
        
        Args:
            key: Preference key
            value: Value to store (JSON serializable)
            
        Returns:
            True if saved successfully
        """
        pass
    
    # Backup and export
    
    def export_data(self, export_type: ExportType,
                   include_conversations: bool = True,
                   include_config: bool = True) -> ExportResult:
        """Export user data for backup or migration.
        
        Args:
            export_type: JSON, SQLite, or encrypted archive
            include_conversations: Include chat history
            include_config: Include preferences and settings
            
        Returns:
            Export file path, size, checksum
        """
        pass
    
    def import_data(self, import_path: Path,
                   merge_strategy: MergeStrategy = MergeStrategy.REPLACE) -> ImportResult:
        """Import data from backup or another device.
        
        Args:
            import_path: Path to exported data
            merge_strategy: How to handle conflicts (replace, merge, skip)
            
        Returns:
            Import status, items imported, any errors
        """
        pass
```

### 2.8 PWA Server Module

```python
class PWAServer:
    """Serves the Progressive Web App to user devices."""
    
    def __init__(self, static_path: Path,
                 api_server: APIServer,
                 config: PWAConfig) -> None:
        """Initialize PWA server.
        
        Args:
            static_path: Directory containing PWA files (HTML, JS, CSS)
            api_server: API server instance for backend integration
            config: Server configuration (host, port, caching)
        """
        pass
    
    def serve_app(self, request: Request) -> HTMLResponse:
        """Serve the main PWA HTML entry point.
        
        Args:
            request: HTTP request
            
        Returns:
            HTML response with PWA shell
        """
        pass
    
    def serve_static(self, path: str) -> FileResponse:
        """Serve static assets (JS, CSS, images).
        
        Args:
            path: Relative path to asset
            
        Returns:
            Static file with appropriate caching headers
        """
        pass
    
    def get_manifest(self) -> JSONResponse:
        """GET /manifest.json - PWA manifest for installability.
        
        Returns:
            Web App Manifest with app name, icons, theme color
        """
        pass
    
    def get_service_worker(self) -> JavaScriptResponse:
        """GET /sw.js - Service worker for offline capability.
        
        Returns:
            Service worker script for caching and background sync
        """
        pass
    
    def handle_captive_portal(self, request: Request) -> RedirectResponse:
        """Handle captive portal detection for first-time connection.
        
        When user connects to WiFi but hasn't opened browser,
        OS may detect and open captive portal check.
        Redirect to PWA automatically.
        
        Args:
            request: Captive portal check request
            
        Returns:
            Redirect to PWA main page
        """
        pass
```

---

## 3. Data Structure Design

### 3.1 SQLite Database Schema

#### Table: conversations


| Field      | Type             | Description                           | Constraints               |
| ---------- | ---------------- | ------------------------------------- | ------------------------- |
| id         | TEXT PRIMARY KEY | UUID v4                               | Unique identifier         |
| title      | TEXT             | User-provided or auto-generated title | Optional                  |
| model_id   | TEXT             | Model used for this conversation      | NOT NULL                  |
| created_at | TIMESTAMP        | Creation time                         | DEFAULT CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP        | Last message time                     | AUTO UPDATE               |
| metadata   | JSON             | Tags, source, custom data             | Optional                  |
| archived   | BOOLEAN          | Soft delete flag                      | DEFAULT FALSE             |


#### Table: messages


| Field           | Type             | Description                                   | Constraints                           |
| --------------- | ---------------- | --------------------------------------------- | ------------------------------------- |
| id              | TEXT PRIMARY KEY | UUID v4                                       | Unique identifier                     |
| conversation_id | TEXT FK          | Parent conversation                           | → conversations(id) ON DELETE CASCADE |
| role            | TEXT             | 'user', 'assistant', 'system'                 | NOT NULL                              |
| content         | TEXT             | Message content                               | NOT NULL                              |
| tool_calls      | JSON             | Function calls (if any)                       | Optional                              |
| tool_results    | JSON             | Function results                              | Optional                              |
| tokens_used     | INTEGER          | Token count for this message                  | Optional                              |
| model_id        | TEXT             | Model that generated response (for assistant) | Optional                              |
| timestamp       | TIMESTAMP        | Message time                                  | DEFAULT CURRENT_TIMESTAMP             |
| attachments     | JSON             | List of file references                       | Optional                              |


#### Table: preferences


| Field      | Type             | Description                   | Constraints |
| ---------- | ---------------- | ----------------------------- | ----------- |
| key        | TEXT PRIMARY KEY | Preference identifier         | Unique      |
| value      | JSON             | Stored value (any JSON type)  | NOT NULL    |
| updated_at | TIMESTAMP        | Last modified                 | AUTO UPDATE |
| category   | TEXT             | Grouping (ui, voice, privacy) | Optional    |


**Note**: Document storage tables (for RAG) are NOT included in Basic tier.
These features are available in the Premium tier with ChromaDB integration.

#### Table: agent_workflows


| Field           | Type             | Description                 | Constraints               |
| --------------- | ---------------- | --------------------------- | ------------------------- |
| id              | TEXT PRIMARY KEY | UUID v4                     | Unique identifier         |
| name            | TEXT             | Human-readable name         | NOT NULL                  |
| enabled         | BOOLEAN          | Active status               | DEFAULT FALSE             |
| trigger_config  | JSON             | Trigger type and parameters | NOT NULL                  |
| actions         | JSON             | List of action configs      | NOT NULL                  |
| conditions      | JSON             | Guard conditions            | Optional                  |
| created_at      | TIMESTAMP        | Creation time               | DEFAULT CURRENT_TIMESTAMP |
| execution_count | INTEGER          | Times executed              | DEFAULT 0                 |
| last_executed   | TIMESTAMP        | Last run time               | Optional                  |


#### Table: agent_executions


| Field        | Type             | Description                               | Constraints               |
| ------------ | ---------------- | ----------------------------------------- | ------------------------- |
| id           | TEXT PRIMARY KEY | UUID v4                                   | Unique identifier         |
| workflow_id  | TEXT FK          | Parent workflow                           | → agent_workflows(id)     |
| status       | TEXT             | 'pending', 'running', 'success', 'failed' | NOT NULL                  |
| started_at   | TIMESTAMP        | Start time                                | DEFAULT CURRENT_TIMESTAMP |
| completed_at | TIMESTAMP        | End time                                  | Optional                  |
| logs         | JSON             | Execution log entries                     | Optional                  |
| result       | JSON             | Final result or error                     | Optional                  |


### 3.2 Data Models (Basic Tier)

**Note**: ChromaDB vector schema for RAG is NOT included in Basic tier.
Vector database and document embeddings are Premium tier features.

```python
from dataclasses import dataclass
from typing import Dict, List, Optional, Any
from enum import Enum
from datetime import datetime

class MessageRole(Enum):
    USER = "user"
    ASSISTANT = "assistant"
    SYSTEM = "system"
    TOOL = "tool"

@dataclass
class Message:
    id: str
    conversation_id: str
    role: MessageRole
    content: str
    tool_calls: Optional[List[Dict]] = None
    tool_results: Optional[List[Dict]] = None
    tokens_used: Optional[int] = None
    model_id: Optional[str] = None
    timestamp: datetime = None
    attachments: Optional[List[str]] = None

@dataclass
class Conversation:
    id: str
    title: Optional[str]
    model_id: str
    messages: List[Message]
    created_at: datetime
    updated_at: datetime
    metadata: Dict[str, Any]
    archived: bool = False

# Note: DocumentChunk dataclass NOT included in Basic tier
# Document embeddings and chunks are Premium tier features

@dataclass
class SkillDefinition:
    id: str
    name: str
    description: str
    version: str
    author: str
    tools: List[Dict[str, Any]]
    config_schema: Optional[Dict]
    permissions: List[str]
    source: str  # file path or marketplace URL
    installed_at: datetime
    enabled: bool = True
```

### 3.4 Data Validation Rules


| Data Type                   | Validation Rule                      | Error Behavior           |
| --------------------------- | ------------------------------------ | ------------------------ |
| **conversation.title**      | Max 200 chars, no control characters | Truncate or reject       |
| **message.content**         | Max 100KB per message                | Truncate with warning    |
| **preferences.value**       | Valid JSON only                      | Reject with parse error  |
| **agent_workflows.actions** | Max 10 actions per workflow          | Reject with limit error  |
| **tokens_used**             | Non-negative integer                 | Correct to 0 if negative |
| **UUID fields**             | Valid UUID v4 format                 | Reject with format error |
| **Timestamps**              | ISO 8601 format                      | Auto-convert to UTC      |


**Note**: Document-related validation rules (file_size, mime_type) are NOT applicable 
in Basic tier. These validations are part of the Premium tier RAG features.

---

## 4. Configuration Parameters

### 4.1 System Configuration (`config/system.yaml`)

```yaml
# Hardware settings
hardware:
  led_patterns:
    power_on: "solid_green"
    wifi_connected: "pulse_blue"
    processing: "blink_fast_white"
    low_battery: "pulse_yellow"
    error: "blink_fast_red"
  button_actions:
    short_press: "wake_or_sleep"
    long_press_3s: "power_off"
    long_press_10s: "factory_reset"
  sleep_settings:
    auto_sleep_minutes: 30
    hibernate_on_critical_battery: true
    wake_on_voice: true
    wake_on_button: true

# Network settings
network:
  wifi:
    mode: "ap"  # ap = access point, client = connect to existing
    ssid_prefix: "PrivateAI"
    channel: 6
    password: null  # null = open for zero-setup, or set for security
  bluetooth:
    enabled: true
    pairing_mode: "just_works"  # or "confirm"
  mdns:
    enabled: true
    hostname: "private-ai.local"

# AI settings
ai:
  default_model: "llama-3.2-3b"
  max_context_length: 8192
  temperature_default: 0.7
  top_p_default: 0.9
  available_models:
    - id: "llama-3.2-3b"
      path: "/models/llama-3.2-3b.Q4_K_M.gguf"
      capabilities: ["chat", "vision"]
    - id: "phi-3-mini"
      path: "/models/Phi-3-mini-4k-instruct.Q4_K_M.gguf"
      capabilities: ["chat", "code"]
  context_management:
    max_conversation_history: 50
    summarize_after_turns: 20

# Voice settings
voice:
  stt:
    model: "whisper-base"
    language: "auto"
    beam_size: 5
  tts:
    model: "piper"
    default_voice: "en_US-lessac-medium"
    speed: 1.0
  wake_word:
    enabled: false
    phrase: "Hey AI"
    threshold: 0.7

# API settings
api:
  host: "0.0.0.0"
  port: 8080
  openai_compatible: true
  cors_origins: ["*"]  # In AP mode, allow all local connections
  max_request_size_mb: 50
  rate_limiting:
    enabled: true
    requests_per_minute: 60

# Data settings (Basic Tier - No RAG)
data:
  database_path: "/data/privateai.db"
  # Note: vector_db_path and documents_path NOT included in Basic tier
  # These are Premium tier features requiring ChromaDB
  backup:
    enabled: true
    interval_days: 7
    keep_count: 4
    encrypt: true
  retention:
    conversation_days: 365
    auto_archive_after_days: 90

# Security settings
security:
  api_key_required: false  # Can enable for multi-user scenarios
  auto_lock_after_minutes: 0  # 0 = never
  encryption:
    at_rest: true
    algorithm: "AES-256-GCM"
  sandbox:
    skill_execution_timeout_sec: 30
    max_file_access_mb: 100
    network_access: false  # Skills cannot access internet

# Skills marketplace
marketplace:
  enabled: true
  primary_url: "https://skills.privateai.io"  # Only used when online
  local_cache_path: "/data/skills"
  auto_update: false
  allow_community_skills: true
```

### 4.2 User Preferences Schema

```yaml
# User-configurable preferences (stored in SQLite)
preferences:
  # UI preferences
  ui:
    theme: "auto"  # auto, light, dark
    font_size: "medium"  # small, medium, large
    message_display: "bubble"  # bubble, compact
    code_highlighting: true
    show_token_count: false
    enter_to_send: true

  # Voice preferences
  voice:
    input_enabled: true
    output_enabled: false
    input_language: "auto"
    output_voice: "en_US-lessac-medium"
    output_speed: 1.0
    auto_detect_language: true

  # Privacy preferences
  privacy:
    conversation_history: true
    auto_save_chats: true
    allow_voice_storage: false
    auto_delete_after_days: 0  # 0 = never
    require_confirmation_for_delete: true

  # Agent preferences
  agent:
    enabled: false
    morning_briefing_time: "08:00"
    email_integration: false
    calendar_integration: false
    file_watch_paths: []
    notification_volume: 0.5

  # Model preferences
  model:
    default_chat_model: "llama-3.2-3b"
    default_vision_model: "llama-3.2-3b"
    default_code_model: "phi-3-mini"
    temperature: 0.7
    thinking_mode_default: false
    show_model_in_response: false
```

---

## 5. Deliverable Specifications

### 5.1 PWA Interface Deliverable

#### 5.1.1 PWA Structure Requirements

**Required Sections**:

- **Chat Interface**: Message history, input field, send button, voice input
- **Model Selector**: Dropdown to switch active model
- **Settings Panel**: User preferences, voice settings, privacy controls
- **Conversation List**: Sidebar with history, search, archive
- **Agent Panel**: 24/7 agent workflows, triggers, execution history

**NOT Included in Basic Tier**:

- **Document Upload**: Drag-drop or file picker for RAG - **Premium tier only**
- **RAG Search**: Document semantic search interface - **Premium tier only**

**Optional Sections**:

- **Skill Marketplace**: Browse, install, manage skills
- **Advanced Settings**: API configuration, system diagnostics, backup
- **Help/Documentation**: User guide, keyboard shortcuts, troubleshooting

#### 5.1.2 Content Specifications

**Main Chat Interface**:

- Message bubbles with user (right) vs assistant (left) alignment
- Streaming text animation for assistant responses
- Code blocks with syntax highlighting and copy button
- Image previews for uploaded files and vision responses
- Timestamp on hover
- Edit/delete message actions

**Voice Input**:

- Push-to-hold button with animated waveform visualization
- Real-time transcription preview
- Cancel/send options after recording
- Voice output toggle (speaker icon)

**NOT Included - Premium Tier Features**:

- **Document RAG**: Upload, OCR, indexing, semantic search
- **Vector Search**: Document embeddings and similarity search
- **Source Citations**: Referencing uploaded documents in responses

#### 5.1.3 Technical Implementation Points

**Libraries/Frameworks**:

- **Frontend**: Vanilla JS or Vue.js 3 (lightweight, no build step needed)
- **Styling**: TailwindCSS (utility-first, small bundle)
- **Icons**: Lucide or Heroicons (lightweight SVG)
- **Code Highlighting**: Prism.js or highlight.js
- **Markdown Rendering**: marked.js with DOMPurify

**File Format**: HTML5 with Service Worker for offline capability

**Naming Convention**:

- Main: `index.html`
- Assets: `app.js`, `styles.css`, `manifest.json`, `sw.js`
- Icons: `icon-192.png`, `icon-512.png`

**Style Requirements**:

- **Color Scheme**:
  - Primary: `#6366f1` (indigo)
  - Background: `#ffffff` (light) / `#0f172a` (dark)
  - Surface: `#f8fafc` (light) / `#1e293b` (dark)
  - Text: `#1e293b` (light) / `#f1f5f9` (dark)
- **Dimensions**:
  - Mobile-first responsive design
  - Chat width: max 768px centered
  - Sidebar: 280px (collapsible on mobile)
- **Font**: System UI font stack (-apple-system, BlinkMacSystemFont, etc.)
- **Layout**: Flexbox/Grid, responsive breakpoints at 640px and 1024px

#### 5.1.4 Implementation Example

```html
<!-- index.html structure -->
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Private AI</title>
  <link rel="manifest" href="/manifest.json">
  <link rel="stylesheet" href="/styles.css">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-gray-50 dark:bg-slate-900 text-gray-900 dark:text-gray-100">
  <div id="app" class="flex h-screen">
    <!-- Sidebar: Conversation list -->
    <aside id="sidebar" class="w-72 bg-white dark:bg-slate-800 border-r border-gray-200 dark:border-slate-700">
      <!-- Conversation list, new chat button -->
    </aside>
    
    <!-- Main: Chat area -->
    <main class="flex-1 flex flex-col">
      <!-- Header: Model selector, settings -->
      <header class="h-14 border-b border-gray-200 dark:border-slate-700 flex items-center px-4">
        <!-- Model dropdown, voice toggle, menu -->
      </header>
      
      <!-- Messages container -->
      <div id="messages" class="flex-1 overflow-y-auto p-4 space-y-4">
        <!-- Message bubbles rendered here -->
      </div>
      
      <!-- Input area -->
      <div class="p-4 border-t border-gray-200 dark:border-slate-700">
        <div class="max-w-3xl mx-auto relative">
          <textarea id="input" rows="1" class="w-full rounded-lg border p-3 pr-12"
            placeholder="Message AI..."></textarea>
          <button id="voice-btn" class="absolute right-3 top-3">🎤</button>
          <button id="send-btn" class="absolute right-10 top-3">➤</button>
        </div>
      </div>
    </main>
  </div>
  <script src="/app.js"></script>
</body>
</html>
```

```javascript
// app.js - Core PWA logic
class PrivateAIApp {
  constructor() {
    this.apiBase = window.location.origin + '/v1';
    this.currentConversation = null;
    this.messageHistory = [];
    this.init();
  }
  
  async init() {
    // Register service worker for offline
    if ('serviceWorker' in navigator) {
      await navigator.serviceWorker.register('/sw.js');
    }
    
    // Load available models
    this.models = await this.fetchModels();
    
    // Setup event listeners
    this.setupEventListeners();
    
    // Create new conversation
    this.createConversation();
  }
  
  async sendMessage(content) {
    // Add user message to UI
    this.addMessageToUI({role: 'user', content});
    
    // Stream response from API
    const response = await fetch(`${this.apiBase}/chat/completions`, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        model: this.currentModel,
        messages: [...this.messageHistory, {role: 'user', content}],
        stream: true
      })
    });
    
    // Stream handling
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let assistantMessage = '';
    
    while (true) {
      const {done, value} = await reader.read();
      if (done) break;
      
      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = JSON.parse(line.slice(6));
          if (data.choices[0].delta.content) {
            assistantMessage += data.choices[0].delta.content;
            this.updateStreamingMessage(assistantMessage);
          }
        }
      }
    }
    
    // Finalize message
    this.addMessageToUI({role: 'assistant', content: assistantMessage});
  }
}
```

---

### 5.2 API Response Deliverable

#### 5.2.1 JSON Response Format

**Chat Completion Response** (`/v1/chat/completions`):

```json
{
  "id": "chatcmpl-abc123",
  "object": "chat.completion",
  "created": 1718821534,
  "model": "llama-3.2-3b",
  "choices": [
    {
      "index": 0,
      "message": {
        "role": "assistant",
        "content": "Hello! How can I help you today?"
      },
      "finish_reason": "stop"
    }
  ],
  "usage": {
    "prompt_tokens": 12,
    "completion_tokens": 9,
    "total_tokens": 21
  }
}
```

**Streaming Chunk** (SSE format):

```
data: {"id":"chatcmpl-abc123","object":"chat.completion.chunk","created":1718821534,"model":"llama-3.2-3b","choices":[{"index":0,"delta":{"content":"Hello"},"finish_reason":null}]}

data: {"id":"chatcmpl-abc123","object":"chat.completion.chunk","created":1718821534,"model":"llama-3.2-3b","choices":[{"index":0,"delta":{"content":"!"},"finish_reason":null}]}

data: {"id":"chatcmpl-abc123","object":"chat.completion.chunk","created":1718821534,"model":"llama-3.2-3b","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}

data: [DONE]
```

#### 5.2.2 WebSocket Message Format

```json
{
  "type": "message",
  "conversation_id": "conv-uuid",
  "role": "user",
  "content": "Hello",
  "timestamp": "2024-06-19T12:34:56Z"
}

{
  "type": "response_chunk",
  "conversation_id": "conv-uuid",
  "chunk": "How can",
  "is_complete": false
}

{
  "type": "tool_call",
  "conversation_id": "conv-uuid",
  "tool": "calendar.get_events",
  "arguments": {"date": "2024-06-19"}
}

{
  "type": "voice_input",
  "audio_format": "wav",
  "audio_data": "base64-encoded-audio"
}
```

---

### 5.3 Skill File Deliverable

#### 5.3.1 Skill.md Format Specification

**File Naming**: `{skill-id}-{version}.md` (e.g., `calendar-sync-v1.0.0.md`)

**Structure**:

```markdown
# Skill: Calendar Sync

## Metadata
- **ID**: calendar-sync
- **Name**: Calendar Sync
- **Version**: 1.0.0
- **Author**: Private AI Team
- **Description**: Synchronize with CalDAV calendars for event queries and scheduling
- **Category**: productivity
- **Permissions**: ["calendar.read", "calendar.write", "network.outbound"]

## Configuration
```json
{
  "server_url": {
    "type": "string",
    "description": "CalDAV server URL",
    "required": true,
    "default": null
  },
  "username": {
    "type": "string",
    "description": "CalDAV username",
    "required": true
  },
  "password": {
    "type": "string",
    "description": "CalDAV password (encrypted storage)",
    "required": true,
    "secret": true
  },
  "default_calendar": {
    "type": "string",
    "description": "Default calendar name",
    "required": false,
    "default": "Personal"
  }
}
```

## Tools

### get_events

Get calendar events for a date range.

**Parameters**:

```json
{
  "start_date": {
    "type": "string",
    "description": "Start date (YYYY-MM-DD)",
    "required": true
  },
  "end_date": {
    "type": "string",
    "description": "End date (YYYY-MM-DD)",
    "required": false
  },
  "calendar": {
    "type": "string",
    "description": "Calendar name (uses default if not specified)",
    "required": false
  }
}
```

**Returns**:

```json
{
  "events": [
    {
      "id": "event-uuid",
      "title": "Meeting with Team",
      "start": "2024-06-19T14:00:00Z",
      "end": "2024-06-19T15:00:00Z",
      "location": "Conference Room A",
      "description": "Weekly sync"
    }
  ],
  "count": 1
}
```

### create_event

Create a new calendar event.

**Parameters**:

```json
{
  "title": {"type": "string", "required": true},
  "start": {"type": "string", "format": "ISO8601", "required": true},
  "end": {"type": "string", "format": "ISO8601", "required": true},
  "location": {"type": "string", "required": false},
  "description": {"type": "string", "required": false},
  "calendar": {"type": "string", "required": false}
}
```

## Prompts

### morning_briefing

System prompt for morning briefing agent:

"You are a helpful morning briefing assistant. Use the calendar tools to 
check today's events and provide a concise summary. Focus on:

- Upcoming meetings with times
- All-day events
- Gaps in schedule for focused work

Be brief and professional."

## Examples

### User Query: "What's on my calendar today?"

**Tool Call**:

```json
{
  "tool": "get_events",
  "arguments": {
    "start_date": "2024-06-19",
    "end_date": "2024-06-19"
  }
}
```

**Expected Response**: "Today you have 3 events: 9am team standup, 2pm client call, and 4pm project review."

```

---

### 5.4 Log File Deliverable

#### 5.4.1 System Log Format

**File**: `/var/log/privateai/system.log`

**Format**: JSON Lines (JSONL) for structured parsing

```json
{"timestamp":"2024-06-19T12:34:56.789Z","level":"INFO","component":"APIServer","event":"request","method":"POST","path":"/v1/chat/completions","client":"192.168.1.105","duration_ms":1234}
{"timestamp":"2024-06-19T12:35:01.234Z","level":"INFO","component":"ModelManager","event":"inference_complete","model":"llama-3.2-3b","tokens_in":15,"tokens_out":156,"duration_ms":1230}
{"timestamp":"2024-06-19T12:35:05.567Z","level":"WARNING","component":"HardwareController","event":"thermal_throttle","temperature_c":75,"action":"reducing_clock"}
{"timestamp":"2024-06-19T12:36:00.000Z","level":"INFO","component":"AgentScheduler","event":"workflow_triggered","workflow_id":"morning-briefing","trigger":"schedule"}
```

#### 5.4.2 Log Rotation

- **Max file size**: 10MB
- **Retention**: 7 files (1 week)
- **Compression**: gzip rotated files

---

### 5.5 Data Export Deliverable

#### 5.5.1 Export File Specifications

**Format**: ZIP archive containing:

```
export_20240619_123456/
├── metadata.json          # Export info, timestamp, version
├── conversations/
│   ├── conv_001.json      # Full conversation with messages
│   └── conv_002.json
├── agent/
│   └── workflows.json     # User-created workflows
├── skills/
│   └── installed_skills.json
└── preferences/
    └── user_prefs.json    # All user settings

# Note: documents/ folder NOT included in Basic tier export
# Document storage and indexing are Premium tier RAG features
```

**Encryption**: Optional AES-256 with user-provided password

---

## 6. Deliverable Completeness Checklist

- **PWA Interface**: Structure, content, format, implementation fully specified
- **API Responses**: JSON format, SSE streaming, WebSocket messages defined
- **Skill Files**: Skill.md format with metadata, tools, prompts, examples
- **Log Files**: JSONL format, rotation policy, compression
- **Data Export**: Archive structure, encryption option
- **Configuration**: YAML schemas for system and user preferences
- **Database**: SQLite schema with all tables and relationships
- **Code Examples**: Python interfaces, HTML/JS PWA structure provided

---

## 7. Items to Confirm

### Architecture Decisions (Basic Tier)

1. **Hot-reload for PWA**: Should PWA hot-reload during development, or static build only?
2. **Skill sandbox level**: Container (Docker), process (seccomp), or language-level (eval restrictions)?
3. **Agent persistence**: Should agent workflows survive device restart, or ephemeral?
4. **Multi-device sync protocol**: Manual export/import, or automated local network sync (mDNS)?

### Interface Decisions

1. **API authentication**: API key only for developers, or also for power users?
2. **Function calling format**: OpenAI style (tools array), or Anthropic style (XML in prompt)?
3. **Voice activity detection**: Built-in (webrtc VAD), or external (silero VAD)?
4. **WebSocket fallback**: Should we support Server-Sent Events as WebSocket fallback?

### Data Decisions

1. **Conversation encryption**: Encrypt at SQLite level, or application level?
2. **Backup destination**: USB export only, or optional encrypted cloud backup (user-controlled)?
3. **Data retention policy**: Auto-delete after N days, or user must manually delete?

---

**Note**: Items related to RAG (Vector DB, document versioning, embedding models, file upload protocols) 
are NOT applicable to Basic tier and are covered in the Premium Architecture Document.

---

*Document generated: April 6, 2026*
*Based on: 01_Requirements_Clarification_Report.md, 02_Technical_Research_Report.md*
*Status: Pending architecture/interface/data decisions (Section 7)*