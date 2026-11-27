# SmartLib — Library Management System

A single-page library system (catalog, members, circulation with waitlists, fines) backed by a C++ service.
Only one subject-specific area is visible in the UI: **Graphics Studio**. Everything else is part of the library workflow.

## Run (Windows)
1. Install MSYS2 UCRT64 with `g++` and `nasm` (as before).
2. Double-click **StartSmartLib.bat** – it opens the website and builds/starts the backend (http://localhost:8080).
   (`StartBackend.bat` alone starts only the backend; open `frontend/index.html` yourself.)
The website works without the backend; fines, text-match search and the System Console need it
(the header chip shows *Backend online / offline*). Fines fall back to plain arithmetic if it is offline.

## How the engineering concepts are integrated (invisibly)
| Library feature | Concept behind it |
|---|---|
| Print book / E-book, loan periods, validation errors | classes, inheritance, polymorphism, custom exceptions, generic repository |
| Waitlist · Return history + Undo | queue (FIFO) · stack (LIFO) |
| Catalog sorting (5 methods) · Find (sequential / binary / instant index) | sorting & searching algorithms |
| Instant lookup · Index inspector (auto-rebuilt, grows past 10 titles) | hash table, linear probing, rehashing |
| Late fees on overdue returns · Fines calculator | 64-bit multiplier in assembly (Booth) via `/api/fine` |
| System Console → Text engine · Server record search | assembly string routines via `/api/search`, `/api/strings` |
| System Console → Control & pipeline | control unit + 5-stage pipeline via `/api/control_unit`, `/api/pipeline` (pipeline code: `COA/pipeline.asm`) |
| System Console → Stack & queue | C++ stack + queue (`PL/StackQueue.h`, `Backend/StackQueueService.cpp`) via `/api/stack`, `/api/queue` |
| Graphics Studio | projection, clipping, texture/lighting renderer, CSS 3D showcase |

## Layout
- `frontend/` index.html, style.css and **script.js** (ALL website JavaScript: app core, backend client, Graphics Studio)
- `Backend/` C++ HTTP service · `PL/` data structures + `books.txt` · `COA/` assembly · `OOPS/`, `CG/` original standalone sources (kept)

## Changes in this version
- Graphics Studio: removed the "See the maths behind every pixel" banner.
- Dashboard: the stat label now reads **Books**.
- System Console → 5-stage pipeline rewritten in plain language (stage names, scenario names, simple explanations, fewer numbers).
- All JavaScript is now in `frontend/script.js` (`engine.js` and `graphics.js` were merged and removed).
- New `COA/pipeline.asm`: simple assembly for the pipeline (`pipelineCycles`, `pipelineDetectHazard`, `pipelineStageAt`). The ideal-run diagram is now built by it.
- New backend stack and queue (`/api/stack`, `/api/queue`) and a System Console tab to try them.
- `StartBackend.bat` assembles `pipeline.asm` and compiles `StackQueueService.cpp` - run it again to rebuild the backend.
