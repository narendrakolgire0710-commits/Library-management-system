; SMARTLIB COA
; 64-bit Subtraction

bits 64
default rel

section .text

global subtract64

subtract64:

    mov rax, rcx
    sub rax, rdx

    ret