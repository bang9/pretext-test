# Pretext Person Silhouette Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a webcam web app that segments a person and reflows fixed text into the live silhouette using Pretext.

**Architecture:** A hidden video element feeds MediaPipe segmentation. The largest connected foreground region is reduced into row widths, and Pretext lays out one line per row into a canvas-backed renderer.

**Tech Stack:** TypeScript, Vite, Canvas 2D, `@chenglou/pretext`, `@mediapipe/tasks-vision`, Vitest

---

### Task 1: Project skeleton

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `index.html`

- [ ] Create the Vite-style package metadata and scripts.
- [ ] Add TypeScript and Vite configuration.
- [ ] Add a minimal HTML shell with a root node.

### Task 2: Core algorithm tests

**Files:**
- Test: `test/mask.test.ts`
- Test: `test/text-stream.test.ts`

- [ ] Write failing tests for largest foreground component extraction.
- [ ] Write failing tests for converting a mask into row bounds.
- [ ] Write failing tests for looping short phrases into a continuous text stream.

### Task 3: Core utilities

**Files:**
- Create: `src/core/mask.ts`
- Create: `src/core/text-stream.ts`
- Create: `src/core/config.ts`

- [ ] Implement the minimal utilities needed to pass the failing tests.
- [ ] Keep row extraction independent from browser APIs.
- [ ] Centralize constants for row count, typography, and processing size.

### Task 4: Runtime pipeline

**Files:**
- Create: `src/core/segmentation.ts`
- Create: `src/core/pretext-layout.ts`
- Create: `src/main.ts`
- Create: `src/style.css`

- [ ] Initialize camera capture and segmentation.
- [ ] Build row-by-row Pretext relayout from live row widths.
- [ ] Render the text silhouette to canvas with a small status HUD.

### Task 5: Verification

**Files:**
- Modify: `README.md`

- [ ] Document setup, browser requirements, and current performance caveats.
- [ ] Run unit tests.
- [ ] Run a production build.
