# Breakpoint — Local Interactive CI/CD Runner & Debugger

A local development tool that executes GitHub Actions workflows inside isolated Docker containers with **step-level breakpoints, pause-on-failure, live container shell inspection, and in-place command editing/retrying** over WebSockets.

## Why Breakpoint?

Debugging CI/CD failures usually means a slow loop: edit YAML → commit → push → wait for a remote runner → fail → repeat. Breakpoint brings an IDE-style debugger workflow to local `.github/workflows` pipelines so you can pause right before a step or immediately after a failure, inspect the live container, fix the command, and retry without restarting the job.

## Features

- **Workflow & Job Discovery:** Parses `.github/workflows/*.yml|yaml` files in any local repository.
- **Containerized Execution:** Mounts the target repository into an `ubuntu:22.04` Docker container (`/workspace`) and cleans up automatically on completion or browser tab close.
- **Real-Time Log Streaming:** Streams `stdout`/`stderr`, step durations, and exit codes over WebSockets with per-step log filtering.
- **Scoped Step Execution:** Run a full job, **Run Step Only**, **Run Until Here**, or **Run From Here**.
- **Interactive Breakpoints & Pause on Failure:** Toggle breakpoints on any step or pause automatically when a step exits non-zero.
- **Live Container Debugger:** While paused, open an interactive shell (`docker exec`), inspect environment variables (`env`) and workspace files (`ls -la`), or **Edit & Retry** the failing command in-place.
- **Environment Injection:** Merges workflow, job, and step `env` blocks (`step > job > workflow`) into each `docker exec` invocation.

## Architecture

```text
Browser UI (HTML/CSS/JS)
   │  REST (/api/config, /api/workflows, /api/health)
   │  WebSocket (run_job, resume, retry_step, exec_cmd)
   ▼
Node.js + Express + ws (server.js & lib/workflow.js)
   │  spawn / exec (docker run, docker exec -e ..., docker rm -f)
   ▼
Docker Container (ubuntu:22.04, repo mounted at /workspace)
```

## Quick Start

### Prerequisites
- [Node.js](https://nodejs.org/) (v18+ recommended)
- [Docker](https://www.docker.com/) running locally

### Setup & Run

```bash
npm install
npm start
```

Open `http://localhost:3000`, enter the absolute path to any local repository containing `.github/workflows/` (for example, `scratch/sample-repo` in this repository), and click **Load Workflows**.

### Run Tests

```bash
npm test
```

## Current Limitations

- `uses:` steps (e.g., `actions/checkout`) are simulated as no-ops since the local repository is already mounted at `/workspace`.
- Jobs execute in `ubuntu:22.04` regardless of `runs-on`.
- Expressions (`${{ ... }}`), `matrix`, `needs`, and `secrets` are not yet evaluated.
