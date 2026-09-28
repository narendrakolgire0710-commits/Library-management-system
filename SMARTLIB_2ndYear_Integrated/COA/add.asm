; SMARTLIB COA
; 64-bit Addition
; RCX = first number
; RDX = second number
; RAX = result

bits 64
default rel

section .text

global add64

add64:

    mov rax, rcx
    add rax, rdx

    ret