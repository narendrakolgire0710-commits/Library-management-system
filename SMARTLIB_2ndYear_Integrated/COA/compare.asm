; SMARTLIB COA
; 64-bit Comparison
;
; RAX = 1  if A > B
; RAX = 0  if A = B
; RAX = -1 if A < B

bits 64
default rel

section .text

global compare64

compare64:

    cmp rcx, rdx

    jg greater
    jl smaller

    mov rax, 0
    ret

greater:

    mov rax, 1
    ret

smaller:

    mov rax, -1
    ret