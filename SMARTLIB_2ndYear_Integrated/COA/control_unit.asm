bits 64
default rel

section .text
global controlUnit

; rcx = opcode
;
; Bit 0 = Register Read
; Bit 1 = ALU Enable
; Bit 2 = Register Write
; Bit 3 = Flag Write

controlUnit:

    cmp rcx, 1
    je ADD_OP

    cmp rcx, 2
    je SUB_OP

    cmp rcx, 3
    je MUL_OP

    cmp rcx, 4
    je CMP_OP

    ; Invalid opcode
    mov rax, 0
    ret

ADD_OP:
    mov rax, 7
    ret

SUB_OP:
    mov rax, 7
    ret

MUL_OP:
    mov rax, 7
    ret

CMP_OP:
    mov rax, 11
    ret