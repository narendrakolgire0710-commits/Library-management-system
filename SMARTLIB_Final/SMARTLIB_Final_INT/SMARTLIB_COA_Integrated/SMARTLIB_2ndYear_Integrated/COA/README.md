# SMARTLIB - COA module

All files here are 64-bit NASM assembly (Win64 calling convention: RCX, RDX, R8, R9 -> RAX).

| File            | What it does                                                                 |
|-----------------|------------------------------------------------------------------------------|
| add / subtract / multiply / compare.asm | basic ALU operations (already in the project)        |
| **control_unit.asm** | **Control signals** (64-bit control word, T1-T5 micro-operations) |
| **pipeline.asm** | **5-stage pipeline**: total cycles, RAW hazard detection, stage of an instruction at a given tick (CO4) |
| **booth.asm**   | **Booth's algorithm**, 64-bit signed multiplication, 128-bit result, step trace |
| **strings.asm** | **String operations**: length, copy, compare, reverse, upper-case, find, count char |

## Booth's algorithm (booth.asm)
Registers: `RCX = M`, `R10 = A`, `RDX = Q`, `R11 = Q-1`, `RSI = counter (64)`.
Every step: look at (Q0, Q-1) -> `10: A = A - M`, `01: A = A + M`, `00/11: nothing`,
then arithmetic-shift-right `A : Q : Q-1` (`SHRD` + `SAR`). Result = `A:Q` (128 bit).

## String operations (strings.asm)
Uses the x86 string instructions: `REPNE SCASB` (length), `LODSB/STOSB` (copy, upper-case,
count), `CMPSB` (compare). `RSI`/`RDI` are saved because they are non-volatile in Win64.

## Web API (Backend/COAService.cpp)
- `GET /api/booth?a=7&b=-3`            Booth multiplication with all 64 steps
- `GET /api/fine?days=12&rate=5`       late fee = days x rate (Booth)
- `GET /api/strings?s=Hello&c=l&t=lo`  string operations
- `GET /api/search?q=comp`             book search (assembly upper-case + find)
- `GET /api/control_unit?opcode=5`     64-bit control word & T1-T5 micro-ops (CO4)
- `GET /api/pipeline?mode=ideal`       5-stage Instruction Pipelining & space-time diagram (CO4)

Frontend page: **System Console** (in frontend/script.js).

## Re-assemble after editing an .asm file
    nasm -f win64 COA/booth.asm   -o COA/booth.o
    nasm -f win64 COA/strings.asm -o COA/strings.o
    nasm -f win64 COA/control_unit.asm -o COA/control_unit.o
    nasm -f win64 COA/pipeline.asm -o COA/pipeline.o
