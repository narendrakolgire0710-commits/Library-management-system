

bits 64
default rel

section .text

global boothMultiply64

boothMultiply64:

    push rsi                    ; RSI is non-volatile in Win64

    xor r10, r10                ; A    = 0
    xor r11d, r11d              ; Q-1  = 0
    mov esi, 64                 ; n    = 64 steps

.step:

    xor eax, eax                ; AL = overflow marker (0)

    test dl, 1                  ; Q0 ?
    jz .q0_is_zero

    ; ---- Q0 = 1 ----
    test r11d, r11d             ; Q-1 ?
    jnz .shift                  ; (1,1) -> nothing

    sub r10, rcx                ; (1,0) -> A = A - M
    seto al
    jmp .shift

.q0_is_zero:
    ; ---- Q0 = 0 ----
    test r11d, r11d
    jz .shift                   ; (0,0) -> nothing

    add r10, rcx                ; (0,1) -> A = A + M
    seto al

.shift:

    ; arithmetic shift right of  A : Q : Q-1
    mov r11d, edx
    and r11d, 1                 ; new Q-1 = old Q0
    shrd rdx, r10, 1            ; Q = (Q >> 1) | (A0 << 63)
    sar r10, 1                  ; A = A >> 1  (sign preserved)

    ; if A +/- M overflowed, the true sign is the opposite of what
    ; the register held, so flip bit 63 of A.
    shl rax, 63                 ; AL(0/1) -> bit 63
    xor r10, rax

    ; optional trace for the web page
    test r9, r9
    jz .next
    mov [r9],      r10          ; A
    mov [r9 + 8],  rdx          ; Q
    mov [r9 + 16], r11          ; Q-1
    add r9, 24

.next:
    dec esi
    jnz .step

    ; ---- product = A : Q ----
    test r8, r8
    jz .done
    mov [r8], r10               ; high 64 bits

.done:
    mov rax, rdx                ; low 64 bits

    pop rsi
    ret
