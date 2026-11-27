
bits 64
default rel

section .text
global controlUnit
global controlUnitCycle

; ---------------------------------------------------------------------
; controlUnit(opcode)
; RCX = Opcode
; RAX = Decoded Control Word
; ---------------------------------------------------------------------
controlUnit:

    cmp rcx, 1
    je .op_add

    cmp rcx, 2
    je .op_sub

    cmp rcx, 3
    je .op_mul

    cmp rcx, 4
    je .op_cmp

    cmp rcx, 5
    je .op_booth

    cmp rcx, 6
    je .op_string

    cmp rcx, 7
    je .op_load

    cmp rcx, 8
    je .op_store

    cmp rcx, 9
    je .op_branch

    cmp rcx, 10
    je .op_hash

    ; Unknown / invalid opcode -> 0
    xor eax, eax
    ret

.op_add:
.op_sub:
.op_mul:
.op_booth:
    ; RegRead (1) + ALUEnable (2) + RegWrite (4) + FlagWrite (8)
    mov rax, 15
    ret

.op_cmp:
    ; RegRead (1) + ALUEnable (2) + FlagWrite (8)  [No RegWrite]
    mov rax, 11
    ret

.op_string:
    ; RegRead (1) + RegWrite (4) + MemRead (16)
    mov rax, 21
    ret

.op_load:
    ; RegRead (1) + MemRead (16) + RegWrite (4)
    mov rax, 21
    ret

.op_store:
    ; RegRead (1) + MemWrite (32)
    mov rax, 33
    ret

.op_branch:
    ; RegRead (1) + ALUEnable (2) + FlagWrite (8) + Branch (64) + PCWrite (128)
    mov rax, 203
    ret

.op_hash:
    ; RegRead (1) + ALUEnable (2) + MemRead (16) + RegWrite (4)
    mov rax, 23
    ret


; ---------------------------------------------------------------------
; controlUnitCycle(opcode, step)
; RCX = Opcode (1-10)
; RDX = Clock cycle step:
;       1 = T1 (Fetch)
;       2 = T2 (Decode)
;       3 = T3 (Execute)
;       4 = T4 (Memory)
;       5 = T5 (Writeback)
; RAX = Active signals during that clock cycle
; ---------------------------------------------------------------------
controlUnitCycle:

    cmp rdx, 1
    je .cycle_t1

    cmp rdx, 2
    je .cycle_t2

    cmp rdx, 3
    je .cycle_t3

    cmp rdx, 4
    je .cycle_t4

    cmp rdx, 5
    je .cycle_t5

    xor eax, eax
    ret

.cycle_t1:
    ; T1: Fetch -> MARLoad (0x0100) + PCWrite (0x0080)
    mov rax, 384
    ret

.cycle_t2:
    ; T2: Decode -> MDRLoad (0x0200) + IRLoad (0x0400)
    mov rax, 1536
    ret

.cycle_t3:
    ; T3: Execute -> Depends on opcode
    cmp rcx, 4
    je .t3_cmp
    cmp rcx, 6
    je .t3_string
    cmp rcx, 7
    je .t3_load
    cmp rcx, 8
    je .t3_store
    cmp rcx, 9
    je .t3_branch

    ; ADD / SUB / MUL / BOOTH / HASH: RegRead (1) + ALUEnable (2) + FlagWrite (8)
    mov rax, 11
    ret

.t3_cmp:
    ; RegRead (1) + ALUEnable (2) + FlagWrite (8)
    mov rax, 11
    ret

.t3_string:
    ; RegRead (1)
    mov rax, 1
    ret

.t3_load:
.t3_store:
    ; RegRead (1) + ALU for address computation (2)
    mov rax, 3
    ret

.t3_branch:
    ; RegRead (1) + ALU (2) + FlagWrite (8) + Branch (64)
    mov rax, 75
    ret

.cycle_t4:
    ; T4: Memory Access
    cmp rcx, 6
    je .t4_mem_read
    cmp rcx, 7
    je .t4_mem_read
    cmp rcx, 8
    je .t4_mem_write
    cmp rcx, 10
    je .t4_mem_read
    ; Pure ALU operations do no memory access in T4
    xor eax, eax
    ret

.t4_mem_read:
    ; MemRead (16)
    mov rax, 16
    ret

.t4_mem_write:
    ; MemWrite (32)
    mov rax, 32
    ret

.cycle_t5:
    ; T5: Writeback
    cmp rcx, 4
    je .t5_none       ; CMP does not write to register
    cmp rcx, 8
    je .t5_none       ; STORE does not write to register
    cmp rcx, 9
    je .t5_branch_wb  ; Branch updates PC if condition true

    ; ADD / SUB / MUL / BOOTH / STRING / LOAD / HASH write to destination register
    mov rax, 4        ; RegWrite (4)
    ret

.t5_branch_wb:
    mov rax, 128      ; PCWrite (128)
    ret

.t5_none:
    xor eax, eax
    ret

; NOTE: the 5-stage pipeline routines now live in COA/pipeline.asm
