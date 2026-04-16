# Setup and Run Guide

## 1. Install dependencies

```bash
cd /Users/yifanxie/playground/flock/product_process_definition/private_AI/private-ai-pilot/server
npm install
```

## 2. Start the pilot server

```bash
npm run dev
```

The app is served at `http://localhost:3000`.

## 3. Walk through the pilot

1. Open `http://localhost:3000` in Chrome, Edge, or Safari.
2. In `Models`, start in the `Basic` section and pick either `Qwen 3.5 1.7B`, `Qwen 3.5 4B`, or another small-family option.
3. Use the family filter in `Basic` if you want to show only Qwen, Llama, Mistral, or Phi.
4. Use `Premium` for around-8B model choices such as `Qwen 3.5 8B`, `Llama 3.1 8B`, or `Mistral 7B`.
5. Use `Enterprise` for `Qwen 3.5 9B` and other enterprise-ready around-8B choices.
6. Click `Download` on an unlocked model.
7. Wait for the simulated progress bar to complete.
8. Click `Load` to activate the model.
9. Open `Chat` and send a message.
10. Open `Documents`, upload one or more files, then run a search.

## 4. Stop the server

Press `Ctrl+C` in the terminal running `npm run dev`.

## 5. Reset the pilot state

Delete `server/state.json` and the files inside `uploads/` if you want to start fresh.

## 6. If the old UI still appears

Do a hard refresh in the browser once so the latest cached app shell is replaced.