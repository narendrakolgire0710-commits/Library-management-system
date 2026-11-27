; =====================================================================
; SMARTLIB COA - 5-STAGE INSTRUCTION PIPELINE (simple version)
; 64-bit NASM, Win64 calling convention: RCX, RDX, R8, R9 -> result in RAX
;
; The 5 stages every instruction passes through, one per clock tick:
;     1 = IF   Fetch      get the instruction from memory
;     2 = ID   Decode     understand it, read the registers
;     3 = EX   Execute    do the calculation in the ALU
;     4 = MEM  Memory     read / write data memory
;     5 = WB   Write back save the answer in a register
;
; Because the stages work at the same time on different instructions,
; one instruction finishes every tick once the line is full.
;
; This file contains the SAME working that the website's
; System Console -> Control & pipeline -> "5-stage pipeline" shows:
;
;   pipelineCycles        total ticks  = n + 4 + stalls
;   pipelineDetectHazard  does instruction i need a value that the
;                         previous instruction has not saved yet?
;   pipelineStageAt       which stage is instruction i in at tick c?
;
; Re-assemble after editing:
;     nasm -f win64 COA/pipeline.asm -o COA/pipeline.o
; =====================================================================

bits 64
default rel

section .text
global pipelineCycles
global pipelineDetectHazard
global pipelineStageAt

; ---------------------------------------------------------------------
; long long pipelineCycles(long long n, long long stalls)
;   RCX = n       number of instructions
;   RDX = stalls  waiting ticks (bubbles) added by hazards
;   RAX = total clock ticks = 5 + (n - 1) + stalls = n + 4 + stalls
;   Example: n = 5, stalls = 0  ->  9 ticks
; ---------------------------------------------------------------------
pipelineCycles:
    cmp rcx, 0
    jle .no_instructions
    mov rax, rcx            ; rax = n
    add rax, 4              ; rax = n + 4   (5 stages + n - 1)
    add rax, rdx            ; rax = n + 4 + stalls
    ret
.no_instructions:
    xor eax, eax            ; nothing to run -> 0 ticks
    ret

; ---------------------------------------------------------------------
; long long pipelineDetectHazard(dest, src1, src2, forwarding)
;   RCX = dest        register written by the earlier instruction
;   RDX = src1        first register read by the next instruction
;   R8  = src2        second register read by the next instruction
;   R9  = forwarding  1 = shortcut hardware present, 0 = not present
;   RAX = 0  no hazard (registers are different)
;         1  hazard, solved by forwarding (0 waiting ticks)
;         2  hazard, must wait 2 ticks (stall)
; ---------------------------------------------------------------------
pipelineDetectHazard:
    cmp rcx, 0              ; register 0 means "no register"
    je .no_hazard
    cmp rcx, rdx            ; dest == src1 ?
    je .hazard
    cmp rcx, r8             ; dest == src2 ?
    je .hazard
.no_hazard:
    xor eax, eax            ; 0 = no hazard
    ret
.hazard:
    cmp r9, 1               ; is forwarding available?
    je .forwarded
    mov rax, 2              ; no forwarding -> 2 waiting ticks
    ret
.forwarded:
    mov rax, 1              ; forwarding -> no waiting
    ret

; ---------------------------------------------------------------------
; long long pipelineStageAt(long long instr, long long tick)
;   RCX = instr  instruction number, 1 = first instruction
;   RDX = tick   clock tick number,  1 = first tick
;   RAX = stage number 1..5 (IF, ID, EX, MEM, WB) or 0 if the
;         instruction is not in the pipeline at that tick
;   Instruction i enters at tick i, so stage = tick - instr + 1.
;   Example: instr 2 at tick 3  ->  3 - 2 + 1 = 2  (ID)
; ---------------------------------------------------------------------
pipelineStageAt:
    mov rax, rdx            ; rax = tick
    sub rax, rcx            ; rax = tick - instr
    inc rax                 ; rax = tick - instr + 1
    cmp rax, 1
    jl .idle                ; not entered yet
    cmp rax, 5
    jg .idle                ; already finished
    ret
.idle:
    xor eax, eax
    ret
