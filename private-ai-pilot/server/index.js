const express = require("express");
const cors = require("cors");
const http = require("http");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const readline = require("readline");
const { Readable } = require("stream");
const { pipeline } = require("stream/promises");
const multer = require("multer");
const WebSocket = require("ws");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const MODE = process.env.MODE || "simulated";
const EXPLICIT_PORT = Boolean(process.env.PORT);
const MAX_PORT_FALLBACKS = 10;

const ROOT_DIR = path.resolve(__dirname, "..");
const CLIENT_DIR = path.join(ROOT_DIR, "client");
const UPLOADS_DIR = path.join(ROOT_DIR, "uploads");
const MODELS_DIR = path.join(ROOT_DIR, "models");
const STATE_FILE = path.join(__dirname, "state.json");

for (const dir of [CLIENT_DIR, UPLOADS_DIR, MODELS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const MODEL_REGISTRY = {
  "qwen-3.5-2b": {
    id: "qwen-3.5-2b",
    name: "Qwen3.5-2B",
    description: "Official Qwen3.5 2B checkpoint for the lightweight base tier.",
    size: "1.6 GB",
    sizeBytes: Math.floor(1.6 * 1024 * 1024 * 1024),
    tier: "basic",
    family: "qwen",
    sizeClass: "small",
    releaseTrack: "Qwen3.5",
    repoId: "Qwen/Qwen3.5-2B",
    repoUrl: "https://huggingface.co/Qwen/Qwen3.5-2B",
    downloadUrl: "https://huggingface.co/Qwen/Qwen3.5-2B",
    quantization: "BF16",
    parameters: "2B",
    inferenceSpeed: "31 tok/s",
    ramRequired: "3 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "qwen-3.5-4b": {
    id: "qwen-3.5-4b",
    name: "Qwen3.5-4B",
    description: "Official Qwen3.5 4B checkpoint and the strongest default choice in the base tier.",
    size: "2.9 GB",
    sizeBytes: Math.floor(2.9 * 1024 * 1024 * 1024),
    tier: "basic",
    family: "qwen",
    sizeClass: "small",
    releaseTrack: "Qwen3.5",
    repoId: "Qwen/Qwen3.5-4B",
    repoUrl: "https://huggingface.co/Qwen/Qwen3.5-4B",
    downloadUrl: "https://huggingface.co/Qwen/Qwen3.5-4B",
    quantization: "BF16",
    parameters: "4B",
    inferenceSpeed: "23 tok/s",
    ramRequired: "5 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "llama-3.2-3b": {
    id: "llama-3.2-3b",
    name: "Llama-3.2-3B-Instruct",
    description: "Official Meta Llama small instruct checkpoint for base-tier comparison.",
    size: "2.0 GB",
    sizeBytes: Math.floor(2.0 * 1024 * 1024 * 1024),
    tier: "basic",
    family: "llama",
    sizeClass: "small",
    releaseTrack: "Llama 3.2",
    repoId: "meta-llama/Llama-3.2-3B-Instruct",
    repoUrl: "https://huggingface.co/meta-llama/Llama-3.2-3B-Instruct",
    downloadUrl: "https://huggingface.co/meta-llama/Llama-3.2-3B-Instruct",
    quantization: "Q4_K_M",
    parameters: "3B",
    inferenceSpeed: "20 tok/s",
    ramRequired: "4 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "ministral-3b": {
    id: "ministral-3b",
    name: "Ministral-3-3B-Instruct-2512",
    description: "Official Mistral small instruct checkpoint for base-tier comparison.",
    size: "2.2 GB",
    sizeBytes: Math.floor(2.2 * 1024 * 1024 * 1024),
    tier: "basic",
    family: "mistral",
    sizeClass: "small",
    releaseTrack: "Ministral 3",
    repoId: "mistralai/Ministral-3-3B-Instruct-2512",
    repoUrl: "https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512",
    downloadUrl: "https://huggingface.co/mistralai/Ministral-3-3B-Instruct-2512",
    quantization: "Q4_K_M",
    parameters: "3B",
    inferenceSpeed: "19 tok/s",
    ramRequired: "4 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "phi-4-mini": {
    id: "phi-4-mini",
    name: "Phi-4-mini-instruct",
    description: "Official Microsoft Phi small instruct checkpoint for base-tier comparison.",
    size: "2.6 GB",
    sizeBytes: Math.floor(2.6 * 1024 * 1024 * 1024),
    tier: "basic",
    family: "phi",
    sizeClass: "small",
    releaseTrack: "Phi-4",
    repoId: "microsoft/Phi-4-mini-instruct",
    repoUrl: "https://huggingface.co/microsoft/Phi-4-mini-instruct",
    downloadUrl: "https://huggingface.co/microsoft/Phi-4-mini-instruct",
    quantization: "INT4",
    parameters: "3.8B",
    inferenceSpeed: "21 tok/s",
    ramRequired: "5 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "qwen-3.5-9b": {
    id: "qwen-3.5-9b",
    name: "Qwen3.5-9B",
    description: "Official Qwen3.5 9B checkpoint for the premium tier.",
    size: "5.8 GB",
    sizeBytes: Math.floor(5.8 * 1024 * 1024 * 1024),
    tier: "premium",
    family: "qwen",
    sizeClass: "large",
    releaseTrack: "Qwen3.5",
    repoId: "Qwen/Qwen3.5-9B",
    repoUrl: "https://huggingface.co/Qwen/Qwen3.5-9B",
    downloadUrl: "https://huggingface.co/Qwen/Qwen3.5-9B",
    quantization: "BF16",
    parameters: "9B",
    inferenceSpeed: "12 tok/s",
    ramRequired: "9 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "llama-3.1-8b": {
    id: "llama-3.1-8b",
    name: "Meta-Llama-3.1-8B-Instruct",
    description: "Official Meta Llama instruct checkpoint for the premium tier.",
    size: "4.9 GB",
    sizeBytes: Math.floor(4.9 * 1024 * 1024 * 1024),
    tier: "premium",
    family: "llama",
    sizeClass: "large",
    releaseTrack: "Llama 3.1",
    repoId: "meta-llama/Meta-Llama-3.1-8B-Instruct",
    repoUrl: "https://huggingface.co/meta-llama/Meta-Llama-3.1-8B-Instruct",
    downloadUrl: "https://huggingface.co/meta-llama/Meta-Llama-3.1-8B-Instruct",
    quantization: "Q4_K_M",
    parameters: "8B",
    inferenceSpeed: "12 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "mistral-7b": {
    id: "mistral-7b",
    name: "Ministral-8B-Instruct-2410",
    description: "Official Mistral around-8B instruct checkpoint for the premium tier.",
    size: "4.8 GB",
    sizeBytes: Math.floor(4.8 * 1024 * 1024 * 1024),
    tier: "premium",
    family: "mistral",
    sizeClass: "large",
    releaseTrack: "Ministral",
    repoId: "mistralai/Ministral-8B-Instruct-2410",
    repoUrl: "https://huggingface.co/mistralai/Ministral-8B-Instruct-2410",
    downloadUrl: "https://huggingface.co/mistralai/Ministral-8B-Instruct-2410",
    quantization: "Q4_K_M",
    parameters: "8B",
    inferenceSpeed: "13 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "phi-3-small-8k-instruct": {
    id: "phi-3-small-8k-instruct",
    name: "Phi-3-small-8k-instruct",
    description: "Official Microsoft around-8B Phi-family instruct checkpoint for premium comparison.",
    size: "4.6 GB",
    sizeBytes: Math.floor(4.6 * 1024 * 1024 * 1024),
    tier: "premium",
    family: "phi",
    sizeClass: "large",
    releaseTrack: "Phi-3",
    repoId: "microsoft/Phi-3-small-8k-instruct",
    repoUrl: "https://huggingface.co/microsoft/Phi-3-small-8k-instruct",
    downloadUrl: "https://huggingface.co/microsoft/Phi-3-small-8k-instruct",
    quantization: "BF16",
    parameters: "7B",
    inferenceSpeed: "15 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "qwen-3.5-9b-enterprise": {
    id: "qwen-3.5-9b-enterprise",
    name: "Qwen3.5-9B",
    description: "Official Qwen3.5 9B checkpoint for enterprise-style deployments.",
    size: "5.8 GB",
    sizeBytes: Math.floor(5.8 * 1024 * 1024 * 1024),
    tier: "enterprise",
    family: "qwen",
    sizeClass: "large",
    releaseTrack: "Qwen3.5",
    repoId: "Qwen/Qwen3.5-9B",
    repoUrl: "https://huggingface.co/Qwen/Qwen3.5-9B",
    downloadUrl: "https://huggingface.co/Qwen/Qwen3.5-9B",
    quantization: "BF16",
    parameters: "9B",
    inferenceSpeed: "12 tok/s",
    ramRequired: "9 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "llama-3.1-8b-enterprise": {
    id: "llama-3.1-8b-enterprise",
    name: "Meta-Llama-3.1-8B",
    description: "Official Meta Llama base checkpoint for enterprise-style deployments.",
    size: "4.9 GB",
    sizeBytes: Math.floor(4.9 * 1024 * 1024 * 1024),
    tier: "enterprise",
    family: "llama",
    sizeClass: "large",
    releaseTrack: "Llama 3.1",
    repoId: "meta-llama/Meta-Llama-3.1-8B",
    repoUrl: "https://huggingface.co/meta-llama/Meta-Llama-3.1-8B",
    downloadUrl: "https://huggingface.co/meta-llama/Meta-Llama-3.1-8B",
    quantization: "Q4_K_M",
    parameters: "8B",
    inferenceSpeed: "12 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "mistral-8b-enterprise": {
    id: "mistral-8b-enterprise",
    name: "Mistral-7B-v0.3",
    description: "Official Mistral base checkpoint for enterprise-style deployments.",
    size: "4.3 GB",
    sizeBytes: Math.floor(4.3 * 1024 * 1024 * 1024),
    tier: "enterprise",
    family: "mistral",
    sizeClass: "large",
    releaseTrack: "Mistral",
    repoId: "mistralai/Mistral-7B-v0.3",
    repoUrl: "https://huggingface.co/mistralai/Mistral-7B-v0.3",
    downloadUrl: "https://huggingface.co/mistralai/Mistral-7B-v0.3",
    quantization: "Q4_K_M",
    parameters: "7B",
    inferenceSpeed: "14 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  },
  "phi-4-8b-enterprise": {
    id: "phi-4-8b-enterprise",
    name: "Phi-3-small-8k-instruct",
    description: "Official Microsoft around-8B Phi-family checkpoint used here for enterprise comparison.",
    size: "4.6 GB",
    sizeBytes: Math.floor(4.6 * 1024 * 1024 * 1024),
    tier: "enterprise",
    family: "phi",
    sizeClass: "large",
    releaseTrack: "Phi-3",
    repoId: "microsoft/Phi-3-small-8k-instruct",
    repoUrl: "https://huggingface.co/microsoft/Phi-3-small-8k-instruct",
    downloadUrl: "https://huggingface.co/microsoft/Phi-3-small-8k-instruct",
    quantization: "BF16",
    parameters: "7B",
    inferenceSpeed: "15 tok/s",
    ramRequired: "8 GB",
    installed: false,
    downloading: false,
    progress: 0
  }
};

const activeDownloads = new Map();
const LEGACY_MODEL_ID_MAP = {
  "qwen-3.5-1.7b": "qwen-3.5-2b",
  "qwen-3.5-8b": "qwen-3.5-9b",
  "qwen-3.5-9b": "qwen-3.5-9b-enterprise"
};
const HF_MODEL_API_BASE = "https://huggingface.co/api/models/";
const HF_REPO_BASE = "https://huggingface.co";
const MODEL_DOWNLOAD_ALLOWLIST = new Set([
  "config.json",
  "generation_config.json",
  "chat_template.jinja",
  "tokenizer.json",
  "tokenizer_config.json",
  "special_tokens_map.json",
  "merges.txt",
  "vocab.json",
  "tokenizer.model",
  "preprocessor_config.json",
  "video_preprocessor_config.json",
  "LICENSE",
  "README.md"
]);
const INFERENCE_WORKER_PATH = path.join(__dirname, "inference_worker.py");

const initialState = {
  loadedModel: null,
  currentModel: null,
  isInferencing: false,
  documents: [],
  conversations: [],
  metrics: {
    bootedAt: new Date().toISOString(),
    sessionCount: 0
  }
};

let currentState = loadState();
const inferenceState = {
  process: null,
  modelId: null,
  ready: false,
  nextRequestId: 1,
  pending: new Map(),
  startPromise: null
};
let activePort = PORT;
let portFallbackAttempts = 0;

function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    return { ...initialState };
  }

  try {
    const saved = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    const migratedLoadedModel = LEGACY_MODEL_ID_MAP[saved.loadedModel] || saved.loadedModel || null;
    const migratedInstalledModels = Object.entries(saved.installedModels || {}).reduce((accumulator, [modelId, flag]) => {
      const nextId = LEGACY_MODEL_ID_MAP[modelId] || modelId;
      accumulator[nextId] = flag;
      return accumulator;
    }, {});
    const hasPersistedLoadedModel =
      migratedLoadedModel && MODEL_REGISTRY[migratedLoadedModel] && hasRealModelWeights(MODEL_REGISTRY[migratedLoadedModel]);
    const merged = {
      ...initialState,
      ...saved,
      loadedModel: hasPersistedLoadedModel ? migratedLoadedModel : null,
      currentModel:
        hasPersistedLoadedModel && MODEL_REGISTRY[migratedLoadedModel]
          ? {
              id: migratedLoadedModel,
              name: MODEL_REGISTRY[migratedLoadedModel].name,
              parameters: MODEL_REGISTRY[migratedLoadedModel].parameters,
              inferenceSpeed: MODEL_REGISTRY[migratedLoadedModel].inferenceSpeed
            }
          : null,
      documents: Array.isArray(saved.documents) ? saved.documents : [],
      conversations: Array.isArray(saved.conversations) ? saved.conversations : []
    };

    Object.keys(migratedInstalledModels).forEach((modelId) => {
      if (MODEL_REGISTRY[modelId] && hasRealModelWeights(MODEL_REGISTRY[modelId])) {
        MODEL_REGISTRY[modelId].installed = true;
      }
    });

    return merged;
  } catch (error) {
    console.warn("Failed to read saved state, starting fresh:", error.message);
    return { ...initialState };
  }
}

function saveState() {
  const serializable = {
    loadedModel: currentState.loadedModel,
    currentModel: currentState.currentModel,
    documents: currentState.documents,
    conversations: currentState.conversations.slice(-20),
    metrics: currentState.metrics,
    installedModels: Object.fromEntries(
      Object.entries(MODEL_REGISTRY)
        .filter(([, model]) => model.installed)
        .map(([id]) => [id, true])
    )
  };

  fs.writeFileSync(STATE_FILE, JSON.stringify(serializable, null, 2));
}

function getModelDownloadLocation(model) {
  return path.join(MODELS_DIR, model.id);
}

function getModelPartialDownloadLocation(model) {
  return path.join(MODELS_DIR, `${model.id}.partial`);
}

function removeDownloadedModelFiles(model) {
  fs.rmSync(getModelDownloadLocation(model), { recursive: true, force: true });
  fs.rmSync(getModelPartialDownloadLocation(model), { recursive: true, force: true });
}

function isWeightFile(filename) {
  return /^model\.safetensors(?:-.*)?\.safetensors$/.test(filename);
}

function shouldDownloadSibling(filename) {
  return isWeightFile(filename) || filename === "model.safetensors.index.json" || MODEL_DOWNLOAD_ALLOWLIST.has(filename);
}

function hasRealModelWeights(model) {
  const downloadLocation = getModelDownloadLocation(model);
  if (!fs.existsSync(downloadLocation)) {
    return false;
  }

  return fs.readdirSync(downloadLocation).some((entry) => isWeightFile(entry));
}

function getInstalledWeightFiles(model) {
  const downloadLocation = getModelDownloadLocation(model);
  if (!fs.existsSync(downloadLocation)) {
    return [];
  }

  return fs.readdirSync(downloadLocation).filter((entry) => isWeightFile(entry));
}

function readDownloadManifest(model) {
  const manifestPath = path.join(getModelDownloadLocation(model), "download-manifest.json");
  if (!fs.existsSync(manifestPath)) {
    return null;
  }

  try {
    return JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (_error) {
    return null;
  }
}

function buildLoadedRuntimeModel(model) {
  const manifest = readDownloadManifest(model);
  const weightFiles = getInstalledWeightFiles(model);

  return {
    id: model.id,
    name: model.name,
    parameters: model.parameters,
    inferenceSpeed: model.inferenceSpeed,
    repoId: model.repoId,
    repoUrl: model.repoUrl,
    downloadLocation: getModelDownloadLocation(model),
    weightFileCount: weightFiles.length,
    revision: manifest?.revision || null,
    totalBytes: manifest?.totalBytes || model.sizeBytes
  };
}

function syncLoadedModelState(modelId) {
  if (!modelId || !MODEL_REGISTRY[modelId]) {
    currentState.loadedModel = null;
    currentState.currentModel = null;
    return null;
  }

  const model = MODEL_REGISTRY[modelId];
  model.installed = hasRealModelWeights(model);

  if (!model.installed) {
    currentState.loadedModel = null;
    currentState.currentModel = null;
    saveState();
    broadcast({ type: "model_unloaded" });
    return null;
  }

  currentState.loadedModel = model.id;
  currentState.currentModel = buildLoadedRuntimeModel(model);
  return model;
}

function getInferencePythonExecutable() {
  const venvPython = path.join(ROOT_DIR, ".venv", "bin", "python");
  if (fs.existsSync(venvPython)) {
    return venvPython;
  }

  return process.env.PYTHON_BIN || "python3";
}

function rejectPendingInferenceRequests(error) {
  for (const { reject } of inferenceState.pending.values()) {
    reject(error);
  }
  inferenceState.pending.clear();
}

function resetInferenceState() {
  inferenceState.process = null;
  inferenceState.modelId = null;
  inferenceState.ready = false;
  inferenceState.startPromise = null;
  rejectPendingInferenceRequests(new Error("Inference worker stopped"));
}

function stopInferenceWorker() {
  if (inferenceState.process) {
    inferenceState.process.kill("SIGTERM");
  }
  resetInferenceState();
}

function handleInferenceWorkerMessage(line, startResolve, startReject) {
  let payload;

  try {
    payload = JSON.parse(line);
  } catch (_error) {
    return;
  }

  if (payload.type === "ready") {
    inferenceState.ready = true;
    startResolve(payload);
    return;
  }

  if (payload.type === "startup_error") {
    const error = new Error(payload.error || "Inference worker failed to start");
    startReject(error);
    stopInferenceWorker();
    return;
  }

  if (!payload.id) {
    return;
  }

  const pendingRequest = inferenceState.pending.get(payload.id);
  if (!pendingRequest) {
    return;
  }

  inferenceState.pending.delete(payload.id);

  if (payload.type === "response") {
    pendingRequest.resolve(payload);
    return;
  }

  pendingRequest.reject(new Error(payload.error || "Inference request failed"));
}

function ensureInferenceWorker(model) {
  if (inferenceState.process && inferenceState.ready && inferenceState.modelId === model.id) {
    return Promise.resolve();
  }

  if (inferenceState.startPromise && inferenceState.modelId === model.id) {
    return inferenceState.startPromise;
  }

  stopInferenceWorker();

  inferenceState.modelId = model.id;
  inferenceState.ready = false;
  inferenceState.startPromise = new Promise((resolve, reject) => {
    const pythonExecutable = getInferencePythonExecutable();
    const worker = spawn(
      pythonExecutable,
      [INFERENCE_WORKER_PATH, "--model-path", getModelDownloadLocation(model), "--model-id", model.id],
      {
        cwd: ROOT_DIR,
        stdio: ["pipe", "pipe", "pipe"]
      }
    );

    inferenceState.process = worker;

    const stdout = readline.createInterface({ input: worker.stdout });
    stdout.on("line", (line) => handleInferenceWorkerMessage(line, resolve, reject));

    worker.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      if (text.trim()) {
        console.error(`[inference-worker] ${text.trim()}`);
      }
    });

    worker.on("error", (error) => {
      reject(error);
      stopInferenceWorker();
    });

    worker.on("exit", (code, signal) => {
      if (!inferenceState.ready) {
        reject(new Error(`Inference worker exited before ready (code ${code}, signal ${signal})`));
      }
      resetInferenceState();
    });
  }).finally(() => {
    inferenceState.startPromise = null;
  });

  return inferenceState.startPromise;
}

function sendInferenceRequest(request) {
  if (!inferenceState.process || !inferenceState.ready) {
    return Promise.reject(new Error("Inference worker is not ready"));
  }

  const id = inferenceState.nextRequestId++;

  return new Promise((resolve, reject) => {
    inferenceState.pending.set(id, { resolve, reject });
    inferenceState.process.stdin.write(`${JSON.stringify({ id, ...request })}\n`);
  });
}

function writeDownloadManifest(model, repoMetadata, files, totalBytes) {
  fs.writeFileSync(
    path.join(getModelDownloadLocation(model), "download-manifest.json"),
    JSON.stringify(
      {
        id: model.id,
        name: model.name,
        repoId: model.repoId,
        repoUrl: model.repoUrl,
        revision: repoMetadata.sha || "main",
        files,
        totalBytes,
        downloadedAt: new Date().toISOString()
      },
      null,
      2
    )
  );
}

function formatModelSize(bytes) {
  const gb = 1024 * 1024 * 1024;
  const mb = 1024 * 1024;
  if (bytes >= gb) {
    return `${(bytes / gb).toFixed(1)} GB`;
  }
  return `${(bytes / mb).toFixed(1)} MB`;
}

async function fetchHfModelMetadata(model) {
  const response = await fetch(`${HF_MODEL_API_BASE}${model.repoId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch Hugging Face metadata (${response.status})`);
  }
  return response.json();
}

function buildHfResolveUrl(repoId, revision, filename) {
  const repoPath = repoId.split("/").map(encodeURIComponent).join("/");
  const filePath = filename.split("/").map(encodeURIComponent).join("/");
  return `${HF_REPO_BASE}/${repoPath}/resolve/${encodeURIComponent(revision)}/${filePath}?download=1`;
}

async function getRemoteFileSize(url, signal) {
  const response = await fetch(url, {
    method: "HEAD",
    redirect: "follow",
    signal
  });
  if (!response.ok) {
    throw new Error(`Failed to inspect remote file (${response.status})`);
  }
  const contentLength = Number.parseInt(response.headers.get("content-length") || "0", 10);
  return Number.isFinite(contentLength) ? contentLength : 0;
}

async function downloadModelFromHuggingFace(model) {
  const controller = new AbortController();
  const partialDownloadLocation = getModelPartialDownloadLocation(model);

  activeDownloads.set(model.id, { controller });

  try {
    const repoMetadata = await fetchHfModelMetadata(model);
    const downloadFiles = (repoMetadata.siblings || [])
      .map((entry) => entry.rfilename)
      .filter((filename) => shouldDownloadSibling(filename));

    if (!downloadFiles.some((filename) => isWeightFile(filename))) {
      throw new Error("No downloadable weight files were found in the Hugging Face repo.");
    }

    const revision = repoMetadata.sha || "main";
    const totalBytes = (
      await Promise.all(
        downloadFiles.map((filename) =>
          getRemoteFileSize(buildHfResolveUrl(model.repoId, revision, filename), controller.signal)
        )
      )
    ).reduce((sum, value) => sum + value, 0);

    model.sizeBytes = totalBytes || model.sizeBytes;
    model.size = totalBytes ? formatModelSize(totalBytes) : model.size;
    removeDownloadedModelFiles(model);
    fs.mkdirSync(partialDownloadLocation, { recursive: true });

    let downloadedBytes = 0;

    for (const filename of downloadFiles) {
      const response = await fetch(buildHfResolveUrl(model.repoId, revision, filename), {
        redirect: "follow",
        signal: controller.signal
      });

      if (!response.ok || !response.body) {
        throw new Error(`Failed to download ${filename} (${response.status})`);
      }

      const destinationPath = path.join(partialDownloadLocation, filename);
      fs.mkdirSync(path.dirname(destinationPath), { recursive: true });

      const sourceStream = Readable.fromWeb(response.body);
      sourceStream.on("data", (chunk) => {
        downloadedBytes += chunk.length;
        model.progress = totalBytes > 0 ? Math.min(99.9, (downloadedBytes / totalBytes) * 100) : model.progress;
        broadcast({
          type: "download_progress",
          modelId: model.id,
          progress: model.progress,
          downloadedBytes,
          totalBytes,
          currentFile: filename
        });
      });

      await pipeline(sourceStream, fs.createWriteStream(destinationPath));
    }

    const finalDownloadLocation = getModelDownloadLocation(model);
    fs.rmSync(finalDownloadLocation, { recursive: true, force: true });
    fs.renameSync(partialDownloadLocation, finalDownloadLocation);
    writeDownloadManifest(model, repoMetadata, downloadFiles, totalBytes);

    model.progress = 100;
    model.downloading = false;
    model.installed = true;
    activeDownloads.delete(model.id);
    saveState();

    broadcast({
      type: "download_complete",
      modelId: model.id,
      model: publicModel(model)
    });
  } catch (error) {
    const cancelled = error.name === "AbortError" || !model.downloading;
    activeDownloads.delete(model.id);
    model.downloading = false;
    model.installed = hasRealModelWeights(model);
    model.progress = 0;
    fs.rmSync(partialDownloadLocation, { recursive: true, force: true });

    broadcast({
      type: cancelled ? "download_cancelled" : "download_failed",
      modelId: model.id,
      error: cancelled ? undefined : error.message
    });
  }
}

function publicModel(model) {
  return {
    id: model.id,
    name: model.name,
    description: model.description,
    size: model.size,
    sizeBytes: model.sizeBytes,
    tier: model.tier,
    family: model.family,
    sizeClass: model.sizeClass,
    releaseTrack: model.releaseTrack,
    repoId: model.repoId,
    repoUrl: model.repoUrl,
    downloadUrl: model.downloadUrl,
    downloadLocation: getModelDownloadLocation(model),
    quantization: model.quantization,
    parameters: model.parameters,
    inferenceSpeed: model.inferenceSpeed,
    ramRequired: model.ramRequired,
    installed: model.installed,
    downloading: model.downloading,
    progress: model.progress,
    locked: Boolean(model.locked)
  };
}

function broadcast(payload) {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(payload));
    }
  });
}

function getSystemStatus() {
  const baseMemory = 2.4;
  const model = currentState.loadedModel ? MODEL_REGISTRY[currentState.loadedModel] : null;
  const modelMemory = model ? Math.min(Number.parseFloat(model.ramRequired), 12) : 0;
  const activityBoost = currentState.isInferencing ? 0.8 : 0;
  const memoryUsed = Math.min(15.5, baseMemory + modelMemory * 0.35 + activityBoost);
  const cpuUsage = Math.min(
    96,
    Math.max(8, Math.round((currentState.isInferencing ? 45 : 15) + Math.random() * 18))
  );
  const temperature = Math.min(
    76,
    Math.max(37, Math.round((model ? 46 : 40) + (currentState.isInferencing ? 10 : 0) + Math.random() * 6))
  );
  const uptimeSeconds = Math.round((Date.now() - new Date(currentState.metrics.bootedAt).getTime()) / 1000);

  return {
    cpuUsage,
    memoryUsedGB: memoryUsed.toFixed(1),
    memoryTotalGB: "16",
    temperature,
    batteryLevel: 82,
    isCharging: true,
    uptimeSeconds,
    currentModel: currentState.currentModel,
    isInferencing: currentState.isInferencing
  };
}

function buildPromptResponse(message, runtimeModel) {
  const modelName = runtimeModel.name;
  const normalized = message.toLowerCase();

  if (normalized.includes("privacy") || normalized.includes("secure")) {
    return `This pilot keeps the full interaction local to the demo server. In a production appliance, ${modelName} would run on-device and your prompts would stay inside the private environment.`;
  }

  if (normalized.includes("rag") || normalized.includes("document")) {
    return `The document workflow in this pilot is intentionally a placeholder. ${modelName} can answer from uploaded files once chunking, embeddings, and retrieval are added in the next implementation phase.`;
  }

  if (normalized.includes("model") || normalized.includes("download")) {
    return `You are currently talking to the simulated ${modelName} runtime loaded from ${runtimeModel.downloadLocation}. The pilot can demonstrate model discovery, real local model downloads, loading delays, and model-specific performance tradeoffs before the inference engine is wired in.`;
  }

  const variants = [
    `This is a simulated local response from ${modelName}. The currently loaded runtime is bound to files in ${runtimeModel.downloadLocation}, so the chat session is tied to the model you actually loaded.`,
    `${modelName} is responding in software-only mode. The goal here is to validate onboarding, model selection, and chat ergonomics with the exact downloaded model that is active in the local runtime.`,
    `The pilot received your prompt and generated this response against the loaded ${modelName} session. The runtime is connected to ${runtimeModel.weightFileCount} downloaded weight file(s), even though generation is still simulated for this pilot.`
  ];

  return variants[message.length % variants.length];
}

function ensureModelExists(modelId, res) {
  const model = MODEL_REGISTRY[modelId];
  if (!model) {
    res.status(404).json({ error: "Model not found" });
    return null;
  }
  return model;
}

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(cors());
app.use(express.json());
app.use(express.static(CLIENT_DIR));

const upload = multer({ dest: UPLOADS_DIR });

app.get("/api/health", (_req, res) => {
  res.json({
    status: "healthy",
    mode: MODE,
    version: "0.1.0",
    loadedModel: currentState.loadedModel,
    now: new Date().toISOString()
  });
});

app.get("/api/system/status", (_req, res) => {
  res.json(getSystemStatus());
});

app.get("/api/models", (_req, res) => {
  res.json({ models: Object.values(MODEL_REGISTRY).map(publicModel) });
});

app.post("/api/models/download/:modelId", (req, res) => {
  const model = ensureModelExists(req.params.modelId, res);
  if (!model) return;

  if (model.locked) {
    res.status(403).json({ error: "Enterprise license required" });
    return;
  }

  model.installed = hasRealModelWeights(model);

  if (model.installed) {
    res.json({ status: "already_installed", model: publicModel(model) });
    return;
  }

  if (model.downloading) {
    res.json({ status: "downloading", progress: model.progress });
    return;
  }

  model.downloading = true;
  model.progress = 0;
  downloadModelFromHuggingFace(model).catch((error) => {
    console.error(`Download failed for ${model.id}:`, error.message);
  });
  res.json({ status: "started", modelId: model.id });
});

app.get("/api/models/download/:modelId/progress", (req, res) => {
  const model = ensureModelExists(req.params.modelId, res);
  if (!model) return;

  res.json({
    modelId: model.id,
    downloading: model.downloading,
    progress: model.progress,
    installed: model.installed
  });
});

app.post("/api/models/download/:modelId/cancel", (req, res) => {
  const model = ensureModelExists(req.params.modelId, res);
  if (!model) return;

  model.downloading = false;
  model.progress = 0;

  const activeDownload = activeDownloads.get(model.id);
  if (activeDownload) {
    activeDownload.controller.abort();
    activeDownloads.delete(model.id);
  }

  fs.rmSync(getModelPartialDownloadLocation(model), { recursive: true, force: true });
  broadcast({ type: "download_cancelled", modelId: model.id });
  res.json({ status: "cancelled", modelId: model.id });
});

app.post("/api/models/load/:modelId", (req, res) => {
  const model = ensureModelExists(req.params.modelId, res);
  if (!model) return;

  model.installed = hasRealModelWeights(model);

  if (!model.installed) {
    res.status(400).json({ error: "Model not installed yet" });
    return;
  }

  const delayMs = model.sizeBytes > 3 * 1024 * 1024 * 1024 ? 2600 : 1400;

  res.json({ status: "loading", estimatedTimeMs: delayMs });

  setTimeout(async () => {
    try {
      const loadedModel = syncLoadedModelState(model.id);
      if (!loadedModel || !currentState.currentModel) {
        return;
      }

      await ensureInferenceWorker(loadedModel);
      currentState.metrics.sessionCount += 1;
      saveState();

      broadcast({
        type: "model_loaded",
        model: currentState.currentModel
      });
    } catch (error) {
      currentState.loadedModel = null;
      currentState.currentModel = null;
      saveState();
      broadcast({
        type: "model_load_failed",
        modelId: model.id,
        error: error.message
      });
    }
  }, delayMs);
});

app.post("/api/models/unload", (_req, res) => {
  stopInferenceWorker();
  currentState.loadedModel = null;
  currentState.currentModel = null;
  saveState();
  broadcast({ type: "model_unloaded" });
  res.json({ status: "unloaded" });
});

app.delete("/api/models/:modelId", (req, res) => {
  const model = ensureModelExists(req.params.modelId, res);
  if (!model) return;

  if (currentState.loadedModel === model.id) {
    res.status(400).json({ error: "Unload the model before deleting it" });
    return;
  }

  model.installed = false;
  model.downloading = false;
  model.progress = 0;
  removeDownloadedModelFiles(model);
  saveState();
  res.json({ status: "deleted", modelId: model.id });
});

app.post("/api/chat", async (req, res) => {
  const message = String(req.body.message || "").trim();

  const loadedModel = syncLoadedModelState(currentState.loadedModel);

  if (!loadedModel || !currentState.currentModel) {
    res.status(400).json({ error: "No model loaded" });
    return;
  }

  if (!message) {
    res.status(400).json({ error: "Message is required" });
    return;
  }

  currentState.isInferencing = true;
  try {
    await ensureInferenceWorker(loadedModel);

    const recentMessages = currentState.conversations
      .filter((entry) => entry.model === currentState.currentModel.name)
      .slice(-6)
      .flatMap((entry) => [
        { role: "user", content: entry.user },
        { role: "assistant", content: entry.assistant }
      ]);

    const result = await sendInferenceRequest({
      type: "generate",
      messages: [...recentMessages, { role: "user", content: message }],
      generation: {
        max_new_tokens: 256,
        temperature: 0.7,
        top_p: 0.8
      }
    });

    currentState.conversations.push({
      askedAt: new Date().toISOString(),
      model: currentState.currentModel.name,
      user: message,
      assistant: result.text
    });
    saveState();

    res.json({
      response: result.text,
      model: currentState.currentModel.name,
      modelId: currentState.currentModel.id,
      downloadLocation: currentState.currentModel.downloadLocation,
      tokensGenerated: result.completion_tokens,
      promptTokens: result.prompt_tokens,
      tokensPerSecond: result.tokens_per_second,
      inferenceTime: result.inference_time_ms
    });
  } catch (error) {
    res.status(500).json({ error: error.message || "Inference failed" });
  } finally {
    currentState.isInferencing = false;
  }
});

app.get("/api/chat/stream", (req, res) => {
  res.status(501).json({ error: "Streaming chat is not implemented yet for the local worker" });
});

app.post("/api/rag/documents", upload.single("file"), (req, res) => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const document = {
    id: req.file.filename,
    filename: req.file.originalname,
    storedName: req.file.filename,
    size: req.file.size,
    uploadedAt: new Date().toISOString(),
    status: "indexing"
  };

  currentState.documents.unshift(document);
  saveState();

  setTimeout(() => {
    const entry = currentState.documents.find((doc) => doc.id === document.id);
    if (entry) {
      entry.status = "indexed";
      saveState();
      broadcast({
        type: "document_indexed",
        document: entry
      });
    }
  }, 1800);

  res.json({
    status: "uploaded",
    document
  });
});

app.get("/api/rag/documents", (_req, res) => {
  res.json({ documents: currentState.documents });
});

app.post("/api/rag/search", (req, res) => {
  const query = String(req.body.query || "").trim();

  if (!query) {
    res.status(400).json({ error: "Query is required" });
    return;
  }

  const documents = currentState.documents.slice(0, 3);
  const results = documents.length
    ? documents.map((doc, index) => ({
        chunk: `Simulated match ${index + 1} for "${query}" from ${doc.filename}. The next phase will replace this with real chunk retrieval and citation-aware responses.`,
        source: doc.filename,
        score: Number((0.93 - index * 0.08).toFixed(2))
      }))
    : [
        {
          chunk: `No uploaded files yet. This placeholder result shows where retrieved passages for "${query}" will appear once document indexing is implemented.`,
          source: "pilot-placeholder",
          score: 0.88
        }
      ];

  res.json({
    query,
    results,
    message: "Search is mocked in the software-only pilot."
  });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(CLIENT_DIR, "index.html"));
});

wss.on("connection", (socket) => {
  socket.send(
    JSON.stringify({
      type: "init",
      currentModel: currentState.currentModel,
      loadedModel: currentState.loadedModel,
      documents: currentState.documents
    })
  );
});

function tryListenNextPort(error) {
  if (EXPLICIT_PORT || portFallbackAttempts >= MAX_PORT_FALLBACKS) {
    return false;
  }

  portFallbackAttempts += 1;
  activePort += 1;
  console.warn(
    `Port ${activePort - 1} was unavailable (${error.code}). Retrying on http://${HOST}:${activePort}...`
  );
  server.listen(activePort, HOST);
  return true;
}

function handleStartupError(error) {
  if ((error.code === "EADDRINUSE" || error.code === "EPERM") && tryListenNextPort(error)) {
    return;
  }

  if (error.code === "EADDRINUSE") {
    console.error(`Private AI pilot could not start because port ${activePort} is already in use.`);
    console.error(`Stop the existing process on http://${HOST}:${activePort} or start with a different PORT.`);
    process.exit(1);
  }

  if (error.code === "EPERM") {
    console.error(`Private AI pilot could not bind to http://${HOST}:${activePort}.`);
    console.error("If you started this from a sandboxed terminal, run it from a normal local terminal instead.");
    process.exit(1);
  }

  console.error("Private AI pilot failed to start:", error);
  process.exit(1);
}

server.on("error", handleStartupError);
wss.on("error", handleStartupError);

server.listen(activePort, HOST, () => {
  console.log(`Private AI pilot server running at http://${HOST}:${activePort}`);
});
