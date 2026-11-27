; SMARTLIB COA
; 64-bit Multiplication

bits 64
default rel

section .text

global multiply64

multiply64:

    mov rax, rcx
    imul rax, rdx

    ret