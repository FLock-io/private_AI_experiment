class PrivateAIPilotApp {
  constructor() {
    this.state = {
      models: [],
      loadedModel: null,
      currentModel: null,
      systemStatus: null,
      documents: [],
      currentTab: "models",
      downloadIntervals: new Map(),
      pendingDownloadModelId: null
    };

    this.ws = null;
    this.cacheElements();
    this.bindEvents();
    this.connectWebSocket();
    this.bootstrap();
  }

  cacheElements() {
    this.elements = {
      tabs: [...document.querySelectorAll(".tab")],
      views: {
        models: document.getElementById("modelsView"),
        chat: document.getElementById("chatView"),
        documents: document.getElementById("documentsView")
      },
      refreshBtn: document.getElementById("refreshBtn"),
      systemStatus: document.getElementById("systemStatus"),
      metricCpu: document.getElementById("metricCpu"),
      metricMemory: document.getElementById("metricMemory"),
      metricTemp: document.getElementById("metricTemp"),
      metricUptime: document.getElementById("metricUptime"),
      currentModelCard: document.getElementById("currentModelCard"),
      currentModelEmpty: document.getElementById("currentModelEmpty"),
      loadedModelName: document.getElementById("loadedModelName"),
      loadedModelMeta: document.getElementById("loadedModelMeta"),
      unloadBtn: document.getElementById("unloadBtn"),
      openChatBtn: document.getElementById("openChatBtn"),
      chatTabBtn: document.getElementById("chatTabBtn"),
      basicModels: document.getElementById("basicModels"),
      premiumModels: document.getElementById("premiumModels"),
      enterpriseModels: document.getElementById("enterpriseModels"),
      basicFamilySelect: document.getElementById("basicFamilySelect"),
      premiumFamilySelect: document.getElementById("premiumFamilySelect"),
      enterpriseFamilySelect: document.getElementById("enterpriseFamilySelect"),
      chatMessages: document.getElementById("chatMessages"),
      chatHeaderMeta: document.getElementById("chatHeaderMeta"),
      messageInput: document.getElementById("messageInput"),
      sendBtn: document.getElementById("sendBtn"),
      composerModel: document.getElementById("composerModel"),
      fileInput: document.getElementById("fileInput"),
      documentList: document.getElementById("documentList"),
      ragSearchInput: document.getElementById("ragSearchInput"),
      ragSearchBtn: document.getElementById("ragSearchBtn"),
      ragResults: document.getElementById("ragResults"),
      toastContainer: document.getElementById("toastContainer"),
      downloadConfirmModal: document.getElementById("downloadConfirmModal"),
      confirmDownloadModelName: document.getElementById("confirmDownloadModelName"),
      confirmDownloadLocation: document.getElementById("confirmDownloadLocation"),
      confirmDownloadSize: document.getElementById("confirmDownloadSize"),
      confirmDownloadSource: document.getElementById("confirmDownloadSource"),
      cancelDownloadConfirmBtn: document.getElementById("cancelDownloadConfirmBtn"),
      confirmDownloadBtn: document.getElementById("confirmDownloadBtn")
    };
  }

  bindEvents() {
    this.elements.tabs.forEach((tab) => {
      tab.addEventListener("click", () => this.switchTab(tab.dataset.tab));
    });

    this.elements.refreshBtn.addEventListener("click", () => this.bootstrap());
    this.elements.unloadBtn.addEventListener("click", () => this.unloadModel());
    this.elements.openChatBtn.addEventListener("click", () => this.switchTab("chat"));
    this.elements.basicFamilySelect.addEventListener("change", () => this.renderModels());
    this.elements.premiumFamilySelect.addEventListener("change", () => this.renderModels());
    this.elements.enterpriseFamilySelect.addEventListener("change", () => this.renderModels());
    this.elements.sendBtn.addEventListener("click", () => this.sendMessage());
    this.elements.messageInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        this.sendMessage();
      }
    });
    this.elements.fileInput.addEventListener("change", (event) => {
      this.uploadFiles(event.target.files);
      event.target.value = "";
    });
    this.elements.ragSearchBtn.addEventListener("click", () => this.searchDocuments());
    this.elements.ragSearchInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        this.searchDocuments();
      }
    });
    this.elements.cancelDownloadConfirmBtn.addEventListener("click", () => this.closeDownloadConfirmation());
    this.elements.confirmDownloadBtn.addEventListener("click", () => this.confirmDownload());
    this.elements.downloadConfirmModal.addEventListener("click", (event) => {
      if (event.target.dataset.closeDownloadConfirm === "true") {
        this.closeDownloadConfirmation();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !this.elements.downloadConfirmModal.classList.contains("hidden")) {
        this.closeDownloadConfirmation();
      }
    });
  }

  async bootstrap() {
    await Promise.all([this.loadModels(), this.loadDocuments(), this.updateSystemStatus()]);
    this.startStatusPolling();
  }

  startStatusPolling() {
    clearTimeout(this.statusTimer);
    this.statusTimer = setTimeout(async () => {
      await this.updateSystemStatus();
      this.startStatusPolling();
    }, 5000);
  }

  connectWebSocket() {
    this.ws = new WebSocket(`ws://${window.location.host}`);

    this.ws.addEventListener("message", (event) => {
      const payload = JSON.parse(event.data);
      this.handleSocketMessage(payload);
    });

    this.ws.addEventListener("close", () => {
      setTimeout(() => this.connectWebSocket(), 2500);
    });
  }

  handleSocketMessage(payload) {
    switch (payload.type) {
      case "init":
        this.state.loadedModel = payload.loadedModel;
        this.state.currentModel = payload.currentModel;
        this.state.documents = payload.documents || this.state.documents;
        this.renderDocuments();
        this.renderCurrentModel();
        break;
      case "download_progress":
        this.updateModelProgress(payload.modelId, payload.progress);
        break;
      case "download_complete":
        this.showToast("Download complete");
        this.loadModels();
        break;
      case "download_cancelled":
        this.showToast("Download cancelled");
        this.loadModels();
        break;
      case "download_failed":
        this.showToast(payload.error || "Download failed");
        this.loadModels();
        break;
      case "model_loaded":
        this.state.loadedModel = payload.model.id;
        this.state.currentModel = payload.model;
        this.renderCurrentModel();
        this.renderModels();
        this.showToast(`${payload.model.name} loaded`);
        break;
      case "model_load_failed":
        this.state.loadedModel = null;
        this.state.currentModel = null;
        this.renderCurrentModel();
        this.renderModels();
        this.showToast(payload.error || "Model failed to load");
        break;
      case "model_unloaded":
        this.state.loadedModel = null;
        this.state.currentModel = null;
        this.renderCurrentModel();
        this.renderModels();
        this.showToast("Model unloaded");
        break;
      case "document_indexed":
        this.state.documents = this.state.documents.map((document) =>
          document.id === payload.document.id ? payload.document : document
        );
        this.renderDocuments();
        this.showToast(`${payload.document.filename} indexed`);
        break;
      default:
        break;
    }
  }

  switchTab(tabName) {
    if (tabName === "chat" && !this.state.currentModel) {
      return;
    }

    this.state.currentTab = tabName;
    this.elements.tabs.forEach((tab) => {
      tab.classList.toggle("is-active", tab.dataset.tab === tabName);
    });

    Object.entries(this.elements.views).forEach(([name, view]) => {
      view.classList.toggle("is-active", name === tabName);
    });
  }

  async loadModels() {
    const response = await fetch("/api/models");
    const data = await response.json();
    this.state.models = data.models;
    this.renderModels();
  }

  async loadDocuments() {
    const response = await fetch("/api/rag/documents");
    const data = await response.json();
    this.state.documents = data.documents;
    this.renderDocuments();
  }

  async updateSystemStatus() {
    try {
      const response = await fetch("/api/system/status");
      const status = await response.json();
      this.state.systemStatus = status;
      this.renderSystemStatus();
    } catch (_error) {
      this.elements.systemStatus.querySelector(".status-text").textContent = "Offline";
      this.elements.systemStatus.querySelector(".status-dot").style.background = "var(--danger)";
    }
  }

  renderSystemStatus() {
    const { systemStatus } = this.state;
    if (!systemStatus) return;

    const dot = this.elements.systemStatus.querySelector(".status-dot");
    const text = this.elements.systemStatus.querySelector(".status-text");
    const stateLabel = systemStatus.currentModel
      ? `Running ${systemStatus.currentModel.name}`
      : "Ready for local demo";

    dot.style.background = systemStatus.temperature > 70 ? "var(--warning)" : "var(--success)";
    text.textContent = stateLabel;
    this.elements.metricCpu.textContent = `${systemStatus.cpuUsage}%`;
    this.elements.metricMemory.textContent = `${systemStatus.memoryUsedGB} / ${systemStatus.memoryTotalGB} GB`;
    this.elements.metricTemp.textContent = `${systemStatus.temperature}°C`;
    this.elements.metricUptime.textContent = this.formatUptime(systemStatus.uptimeSeconds);
  }

  renderModels() {
    const basicSelection = this.elements.basicFamilySelect.value;
    const premiumSelection = this.elements.premiumFamilySelect.value;
    const enterpriseSelection = this.elements.enterpriseFamilySelect.value;

    this.elements.basicModels.innerHTML = this.renderTier("basic", basicSelection);
    this.elements.premiumModels.innerHTML = this.renderTier("premium", premiumSelection);
    this.elements.enterpriseModels.innerHTML = this.renderTier("enterprise", enterpriseSelection);

    document.querySelectorAll("[data-action]").forEach((button) => {
      button.addEventListener("click", (event) => this.handleModelAction(event));
    });
  }

  renderTier(tier, familyFilter) {
    return this.state.models
      .filter((model) => model.tier === tier)
      .filter((model) => familyFilter === "all" || model.family === familyFilter)
      .sort((left, right) => this.modelSortKey(left) - this.modelSortKey(right))
      .map((model) => this.modelCardMarkup(model))
      .join("");
  }

  modelSortKey(model) {
    const familyOrder = { qwen: 0, llama: 1, mistral: 2, phi: 3 };
    const tierOrder = { basic: 0, premium: 10, enterprise: 20 };
    const familyRank = familyOrder[model.family] ?? 9;
    const numericParams = Number.parseFloat(model.parameters) || 99;
    return (tierOrder[model.tier] ?? 99) + familyRank + numericParams / 100;
  }

  modelCardMarkup(model) {
    const isLoaded = this.state.loadedModel === model.id;
    const classes = [
      "model-card",
      model.installed ? "installed" : "",
      isLoaded ? "loaded" : "",
      model.locked ? "locked" : ""
    ]
      .filter(Boolean)
      .join(" ");

    const progressMarkup = model.downloading
      ? `
        <div class="progress-block">
          <div class="progress-track"><div class="progress-bar" style="width:${model.progress}%"></div></div>
          <small>${Math.round(model.progress)}% downloaded</small>
        </div>
      `
      : "";

    const downloadTooltip = model.downloadUrl ? this.escapeAttribute(model.downloadUrl) : "";
    const actions = model.locked
      ? `<button class="ghost-btn" type="button" disabled>Catalog locked</button>`
      : isLoaded
        ? `<button class="secondary-btn" type="button" data-action="unload">Unload</button>`
        : model.installed
          ? `
            <button class="secondary-btn" type="button" data-action="delete" data-model-id="${model.id}">Delete</button>
            <button class="primary-btn" type="button" data-action="load" data-model-id="${model.id}">Load</button>
          `
          : model.downloading
            ? `<button class="secondary-btn" type="button" data-action="cancel" data-model-id="${model.id}">Cancel</button>`
            : `<button class="primary-btn download-btn" type="button" data-action="download" data-model-id="${model.id}" title="${downloadTooltip}" data-tooltip="${downloadTooltip}">Download</button>`;

    return `
      <article class="${classes}">
        <div class="model-card-top">
          <div>
            <div class="model-name">${model.name}</div>
            <div class="model-repo">
              <a href="${model.repoUrl}" target="_blank" rel="noreferrer">${model.repoId}</a>
            </div>
            <div class="model-meta">
              <span class="meta-chip">${this.familyLabel(model.family)}</span>
              <span class="meta-chip">${model.releaseTrack}</span>
              <span class="meta-chip">${model.parameters}</span>
              <span class="meta-chip">${model.quantization}</span>
            </div>
          </div>
          <span class="badge ${this.tierBadgeClass(model.tier)}">${isLoaded ? "Loaded" : this.tierLabel(model.tier)}</span>
        </div>
        <p class="model-desc">${model.description}</p>
        ${progressMarkup}
        <div class="model-card-bottom">
          <div class="model-meta">
            <span class="meta-chip">${model.size}</span>
            <span class="meta-chip">${model.inferenceSpeed}</span>
            <span class="meta-chip">${model.ramRequired} RAM</span>
          </div>
        </div>
        <div class="model-actions">${actions}</div>
      </article>
    `;
  }

  tierBadgeClass(tier) {
    if (tier === "basic") return "badge-basic";
    if (tier === "premium") return "badge-premium";
    return "badge-enterprise";
  }

  tierLabel(tier) {
    if (tier === "basic") return "Base";
    if (tier === "premium") return "Premium";
    return "Enterprise";
  }

  familyLabel(family) {
    if (family === "qwen") return "Qwen";
    if (family === "llama") return "Llama";
    if (family === "mistral") return "Mistral";
    if (family === "phi") return "Phi";
    return "Custom";
  }

  updateModelProgress(modelId, progress) {
    this.state.models = this.state.models.map((model) =>
      model.id === modelId ? { ...model, downloading: progress < 100, progress } : model
    );
    this.renderModels();
  }

  async handleModelAction(event) {
    const action = event.currentTarget.dataset.action;
    const modelId = event.currentTarget.dataset.modelId;

    if (action === "download") {
      this.openDownloadConfirmation(modelId);
      return;
    }

    if (action === "cancel") {
      await fetch(`/api/models/download/${modelId}/cancel`, { method: "POST" });
      await this.loadModels();
      return;
    }

    if (action === "load") {
      const response = await fetch(`/api/models/load/${modelId}`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        this.showToast(data.error || "Failed to load model");
        await this.loadModels();
        return;
      }
      this.showToast("Loading model...");
      return;
    }

    if (action === "delete") {
      await fetch(`/api/models/${modelId}`, { method: "DELETE" });
      this.showToast("Model removed");
      await this.loadModels();
      return;
    }

    if (action === "unload") {
      await this.unloadModel();
    }
  }

  async startDownload(modelId) {
    try {
      const response = await fetch(`/api/models/download/${modelId}`, { method: "POST" });
      const data = await response.json();

      if (!response.ok) {
        this.showToast(data.error || "Failed to start download");
        return;
      }

      this.showToast(data.status === "already_installed" ? "Model already installed" : "Download started");
      await this.loadModels();
    } catch (_error) {
      this.showToast("Failed to start download");
    }
  }

  openDownloadConfirmation(modelId) {
    const model = this.state.models.find((entry) => entry.id === modelId);
    if (!model) return;

    this.state.pendingDownloadModelId = modelId;
    this.elements.confirmDownloadModelName.textContent = model.name;
    this.elements.confirmDownloadLocation.textContent = model.downloadLocation || "private-ai-pilot/models";
    this.elements.confirmDownloadSize.textContent = model.size;
    this.elements.confirmDownloadSource.textContent = model.downloadUrl || model.repoUrl || model.repoId;
    this.elements.downloadConfirmModal.classList.remove("hidden");
  }

  closeDownloadConfirmation() {
    this.state.pendingDownloadModelId = null;
    this.elements.downloadConfirmModal.classList.add("hidden");
  }

  async confirmDownload() {
    const { pendingDownloadModelId } = this.state;
    if (!pendingDownloadModelId) {
      return;
    }

    this.closeDownloadConfirmation();
    await this.startDownload(pendingDownloadModelId);
  }

  renderCurrentModel() {
    const hasModel = Boolean(this.state.currentModel);

    this.elements.currentModelCard.classList.toggle("hidden", !hasModel);
    this.elements.currentModelEmpty.classList.toggle("hidden", hasModel);
    this.elements.chatTabBtn.disabled = !hasModel;
    this.elements.messageInput.disabled = !hasModel;
    this.elements.sendBtn.disabled = !hasModel;

    if (!hasModel) {
      this.elements.loadedModelName.textContent = "";
      this.elements.loadedModelMeta.textContent = "";
      this.elements.chatHeaderMeta.textContent = "Load a model to begin.";
      this.elements.composerModel.textContent = "No model loaded";
      return;
    }

    this.elements.loadedModelName.textContent = this.state.currentModel.name;
    this.elements.loadedModelMeta.textContent = `${this.state.currentModel.parameters} • ${this.state.currentModel.inferenceSpeed}`;
    this.elements.chatHeaderMeta.textContent = `Connected to ${this.state.currentModel.name}`;
    this.elements.composerModel.textContent = this.state.currentModel.name;
  }

  async unloadModel() {
    await fetch("/api/models/unload", { method: "POST" });
  }

  async sendMessage() {
    const message = this.elements.messageInput.value.trim();
    if (!message || !this.state.currentModel) return;

    this.addMessage("user", message);
    this.elements.messageInput.value = "";

    const thinkingUi = this.createThinkingMessage(message);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message })
      });
      const data = await response.json();

      if (!response.ok) {
        this.stopThinkingMessage(thinkingUi);
        thinkingUi.node.remove();
        this.showToast(data.error || "Chat failed");
        await this.bootstrap();
        return;
      }

      const thinkingSummary = this.finishThinkingMessage(thinkingUi);
      thinkingUi.node.innerHTML = `
        <p>${this.escapeHtml(data.response)}</p>
        ${thinkingSummary}
        <span class="message-meta">${data.model} • ${data.tokensGenerated} tokens • ${data.tokensPerSecond} tok/s • ${data.inferenceTime} ms</span>
      `;
    } catch (_error) {
      this.stopThinkingMessage(thinkingUi);
      thinkingUi.node.remove();
      this.showToast("Connection failed");
    }
  }

  addMessage(role, content) {
    const article = document.createElement("article");
    article.className = `message ${role}`;
    article.innerHTML = `<p>${this.escapeHtml(content)}</p>`;
    this.elements.chatMessages.appendChild(article);
    this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
    return article;
  }

  createThinkingMessage(message) {
    const article = document.createElement("article");
    article.className = "message assistant thinking-message";

    const snippets = [];
    const candidateSnippets = this.buildThinkingSnippets(message);
    let pointer = 0;

    article.innerHTML = `
      <div class="thinking-panel">
        <div class="thinking-header">
          <span class="thinking-label">Thinking locally</span>
          <span class="thinking-elapsed">0s</span>
        </div>
        <div class="thinking-live"></div>
      </div>
    `;

    this.elements.chatMessages.appendChild(article);
    this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;

    const elapsedNode = article.querySelector(".thinking-elapsed");
    const liveNode = article.querySelector(".thinking-live");
    const startedAt = Date.now();

    const renderLiveSnippets = () => {
      liveNode.innerHTML = snippets
        .slice(-3)
        .map(
          (snippet) => `
            <div class="thinking-line">
              <span class="thinking-dot"></span>
              <span>${this.escapeHtml(snippet)}</span>
            </div>
          `
        )
        .join("");
      this.elements.chatMessages.scrollTop = this.elements.chatMessages.scrollHeight;
    };

    const pushSnippet = (snippet) => {
      snippets.push(snippet);
      renderLiveSnippets();
    };

    pushSnippet(candidateSnippets[pointer]);
    pointer += 1;

    const intervalId = setInterval(() => {
      elapsedNode.textContent = this.formatThinkingDuration(Date.now() - startedAt, true);

      if (pointer < candidateSnippets.length) {
        pushSnippet(candidateSnippets[pointer]);
        pointer += 1;
      } else {
        const rollingSnippet = this.buildRollingThinkingSnippet(message, snippets.length);
        pushSnippet(rollingSnippet);
      }
    }, 1100);

    return {
      node: article,
      intervalId,
      startedAt,
      snippets,
      elapsedNode
    };
  }

  stopThinkingMessage(thinkingUi) {
    clearInterval(thinkingUi.intervalId);
  }

  finishThinkingMessage(thinkingUi) {
    this.stopThinkingMessage(thinkingUi);
    const durationMs = Date.now() - thinkingUi.startedAt;
    const detailMarkup = thinkingUi.snippets
      .map(
        (snippet) => `
          <div class="thinking-line">
            <span class="thinking-dot"></span>
            <span>${this.escapeHtml(snippet)}</span>
          </div>
        `
      )
      .join("");

    return `
      <details class="thinking-summary">
        <summary>Show thinking • worked for ${this.formatThinkingDuration(durationMs)}</summary>
        <div class="thinking-summary-body">
          ${detailMarkup}
        </div>
      </details>
    `;
  }

  buildThinkingSnippets(message) {
    const promptPreview = this.trimWords(message, 8);
    const topic = this.extractThinkingTopic(message);
    return [
      `Reading your prompt: "${promptPreview}"`,
      `Routing the request through ${this.state.currentModel?.name || "the loaded model"}`,
      `Building a reply about ${topic}`,
      "Checking wording for clarity and tone",
      "Finalizing the response before sending it back"
    ];
  }

  buildRollingThinkingSnippet(message, index) {
    const variants = [
      `Expanding on the request about ${this.extractThinkingTopic(message)}`,
      "Reviewing the draft for helpfulness",
      "Refining phrasing and trimming repetition",
      "Preparing the final answer for the chat panel"
    ];
    return variants[index % variants.length];
  }

  extractThinkingTopic(message) {
    const clean = message
      .toLowerCase()
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter((word) => word.length > 2);

    if (!clean.length) {
      return "your request";
    }

    return this.trimWords(clean.slice(0, 4).join(" "), 4);
  }

  trimWords(value, maxWords) {
    const words = String(value).trim().split(/\s+/);
    if (words.length <= maxWords) {
      return words.join(" ");
    }
    return `${words.slice(0, maxWords).join(" ")}...`;
  }

  formatThinkingDuration(durationMs, compact = false) {
    const totalSeconds = Math.max(1, Math.round(durationMs / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (compact) {
      if (!minutes) return `${seconds}s`;
      return `${minutes}m ${seconds}s`;
    }

    if (!minutes) {
      return `${seconds} second${seconds === 1 ? "" : "s"}`;
    }

    const minuteLabel = `${minutes} minute${minutes === 1 ? "" : "s"}`;
    const secondLabel = `${seconds} second${seconds === 1 ? "" : "s"}`;
    return `${minuteLabel} ${secondLabel}`;
  }

  async uploadFiles(fileList) {
    const files = [...fileList];
    for (const file of files) {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/rag/documents", {
        method: "POST",
        body: formData
      });
      const data = await response.json();
      if (response.ok) {
        this.state.documents.unshift(data.document);
        this.renderDocuments();
        this.showToast(`${file.name} uploaded`);
      }
    }
  }

  renderDocuments() {
    if (!this.state.documents.length) {
      this.elements.documentList.className = "document-list empty-state";
      this.elements.documentList.textContent = "No documents uploaded yet.";
      return;
    }

    this.elements.documentList.className = "document-list";
    this.elements.documentList.innerHTML = this.state.documents
      .map(
        (document) => `
          <article class="document-card">
            <strong>${this.escapeHtml(document.filename)}</strong>
            <div class="document-meta">
              <span>${this.formatBytes(document.size)}</span>
              <span>${document.status}</span>
              <span>${new Date(document.uploadedAt).toLocaleString()}</span>
            </div>
          </article>
        `
      )
      .join("");
  }

  async searchDocuments() {
    const query = this.elements.ragSearchInput.value.trim();
    if (!query) return;

    const response = await fetch("/api/rag/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query })
    });
    const data = await response.json();

    if (!response.ok) {
      this.showToast(data.error || "Search failed");
      return;
    }

    this.elements.ragResults.className = "result-list";
    this.elements.ragResults.innerHTML = data.results
      .map(
        (result) => `
          <article class="result-card">
            <p>${this.escapeHtml(result.chunk)}</p>
            <div class="result-meta">
              <span>${this.escapeHtml(result.source)}</span>
              <span>Score ${Math.round(result.score * 100)}%</span>
            </div>
          </article>
        `
      )
      .join("");
  }

  showToast(message) {
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    this.elements.toastContainer.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 2500);
  }

  formatUptime(totalSeconds) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  }

  formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  escapeHtml(value) {
    const div = document.createElement("div");
    div.textContent = value;
    return div.innerHTML;
  }

  escapeAttribute(value) {
    return this.escapeHtml(value).replace(/"/g, "&quot;");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new PrivateAIPilotApp();
});
