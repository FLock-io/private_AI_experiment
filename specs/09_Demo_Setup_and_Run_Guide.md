# Private AI v0 Demo Setup and Run Guide

## Purpose

This guide explains how to set up the current **Private AI v0** prototype scaffold and prepare the Raspberry Pi environment for the demo described in `08_Prototype_Implementation_Plan.md`.

## Current Status

The repository currently includes the **Phase 1 implementation**:

- project scaffold under `private-ai-v0/`
- Raspberry Pi bootstrap script
- Python workspace setup script
- backend dependency list and environment template

This means you can fully complete the **base system setup** today.

The full end-to-end chat demo still depends on later implementation phases such as:

- building `llama.cpp`
- downloading a GGUF model
- adding the FastAPI backend application
- adding the browser-based frontend

## What You Need

### Hardware

- Raspberry Pi 5 with 8GB RAM
- microSD card, 128GB recommended
- official or equivalent USB-C power supply
- Ethernet connection for first-time setup
- optional USB microphone

### Software on Your Laptop

- Raspberry Pi Imager
- Terminal / SSH client
- this project checked out locally

## Step 1: Flash Raspberry Pi OS

1. Open Raspberry Pi Imager.
2. Select:
  - Device: `Raspberry Pi 5`
  - OS: `Raspberry Pi OS Lite (64-bit)`
  - Storage: your microSD card
3. Open the advanced settings.
4. Set:
  - hostname: `private-ai-v0`
  - username: `pi`
  - password: `privateai2026`
  - enable SSH with password authentication
  - optional temporary WiFi if you want internet during setup
5. Flash the card and eject it when complete.

## Step 2: Boot the Pi and Connect

1. Insert the microSD card into the Pi.
2. Connect Ethernet.
3. Connect power.
4. Wait 2 to 3 minutes for the first boot.
5. From your laptop, connect over SSH:

```bash
ssh pi@private-ai-v0.local
```

If mDNS does not resolve, use the Pi's IP address instead:

```bash
ssh pi@192.168.1.XXX
```

## Step 3: Copy the Demo Scaffold to the Pi

From your laptop, copy the scaffold directory to the Pi:

```bash
scp -r /path/to/private_AI/private-ai-v0 pi@private-ai-v0.local:~/
```

If you are already on the Pi and the project exists in git elsewhere, you can also clone or copy it there. The important part is that the Pi ends up with:

```bash
~/private-ai-v0
```

## Step 4: Run the Raspberry Pi Bootstrap Script

SSH into the Pi and run:

```bash
cd ~/private-ai-v0
./scripts/bootstrap_pi.sh
```

This script will:

- update apt metadata
- upgrade installed packages
- install the system dependencies from Phase 1
- enable the `performance` CPU governor configuration

## Step 5: Set Up the Project Workspace

Still on the Pi, run:

```bash
cd ~/private-ai-v0
./scripts/setup_workspace.sh
```

This script will:

- create the project directories if needed
- create `~/private-ai-v0/venv`
- install Python backend dependencies
- create `backend/.env` from `backend/.env.example`

## Step 6: Activate the Virtual Environment

```bash
cd ~/private-ai-v0
source venv/bin/activate
```

## Step 7: Verify Phase 1 Completed Successfully

Run these checks:

```bash
python -c "import fastapi, uvicorn, pydantic, multipart; print('phase1-ok')"
ls -la backend
ls -la scripts
```

Expected result:

- the Python command prints `phase1-ok`
- `backend/.env` exists
- both setup scripts are present

## Step 8: What You Can Run Right Now

At the current repository state, the runnable part is the **environment bootstrap**, not the full chat demo yet.

If your goal is to confirm the current implementation works, you are done after Step 7.

## Step 9: Next Steps Required for the Full Demo

To run the full Private AI demo described in the implementation plan, continue with the next phases:

1. Build `llama.cpp` with ARM optimizations.
2. Download the GGUF model into `~/private-ai-v0/models/`.
3. Add the FastAPI backend app under `~/private-ai-v0/backend/`.
4. Start the local LLM server.
5. Start the API server.
6. Add and serve the frontend/PWA.

Those steps are described in `08_Prototype_Implementation_Plan.md`, but they are not fully implemented in code in this repository yet.

## Recommended Command Sequence

If you want the shortest working sequence for the current Phase 1 setup, use:

```bash
ssh pi@private-ai-v0.local
cd ~/private-ai-v0
./scripts/bootstrap_pi.sh
./scripts/setup_workspace.sh
source venv/bin/activate
python -c "import fastapi, uvicorn, pydantic, multipart; print('phase1-ok')"
```

## Files Added for This Setup

- `private-ai-v0/README.md`
- `private-ai-v0/backend/requirements.txt`
- `private-ai-v0/backend/.env.example`
- `private-ai-v0/scripts/bootstrap_pi.sh`
- `private-ai-v0/scripts/setup_workspace.sh`

## Troubleshooting

### `./scripts/bootstrap_pi.sh` fails on `apt-get`

You are probably not running on Raspberry Pi OS or another Debian-based Linux distribution. Run this script on the Pi, not on macOS.

### `scp` cannot resolve `private-ai-v0.local`

Use the Pi's IP address instead:

```bash
scp -r /path/to/private_AI/private-ai-v0 pi@192.168.1.XXX:~/
```

### Python packages fail to install

Make sure the Pi has internet access during setup, either through Ethernet or temporary WiFi.

## Summary

If you follow Steps 1 through 7, you will have the demo's **Phase 1 base system setup** completed and ready for the next implementation phase.