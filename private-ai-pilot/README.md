# Private AI Software-Only Pilot

This app is a local pilot that simulates the Private AI appliance experience without requiring hardware.

## What it includes

- Model catalog with simulated download, load, unload, and delete flows
- Tiered model catalog with `Basic`, `Premium`, and `Enterprise` sections
- Qwen 3.5 entries for `1.7B`, `4B`, `8B`, and `9B`
- Family filters so users can switch among Qwen, Llama, Mistral, and Phi options
- Local chat UI with simulated model latency and response metrics
- Document upload plus mock indexing and retrieval placeholders
- Live system status updates via WebSocket
- Installable PWA shell for localhost demos

## Project structure

```text
private-ai-pilot/
├── client/
│   ├── app.js
│   ├── icon.svg
│   ├── index.html
│   ├── manifest.json
│   ├── styles.css
│   └── sw.js
├── docs/
├── models/
├── server/
│   ├── index.js
│   └── package.json
└── uploads/
```

## Setup

1. Open a terminal in `private-ai-pilot/server`.
2. Run `npm install`.

## Run

1. From `private-ai-pilot/server`, run `npm run dev`.
2. Open [http://localhost:3000](http://localhost:3000).
3. In `Basic`, choose from `Qwen 3.5 1.7B`, `Qwen 3.5 4B`, or other family models around `<=4B`.
4. In `Premium`, choose from around-8B options such as `Qwen 3.5 8B`, `Llama 3.1 8B`, or `Mistral 7B`.
5. In `Enterprise`, choose from `Qwen 3.5 9B` and other around-8B enterprise slots.
6. Use the family filters in each section if you want to narrow the list.
7. Download an unlocked model and click `Load`.
8. Open the `Chat` tab and send a prompt.
9. Open the `Documents` tab to upload files and try the mock search flow.

## Notes

- The app persists installed models, selected runtime, and uploaded document metadata in `server/state.json`.
- Uploaded files are stored in `uploads/`.
- This pilot uses simulated responses. It does not download or execute real LLM weights.
- The model names in the pilot catalog are product-facing simulated options intended to support pilot selection flows.
- If the page still shows an older layout, do one hard refresh so the updated service worker and cache version take effect.

