; SMARTLIB COA
; String operations using the x86 string instructions
; (scasb, lodsb, stosb, cmpsb, rep prefixes)
;
; All strings are NULL terminated (C style).
;
; Win64 calling convention:
;   arguments  : RCX, RDX, R8, R9
;   return     : RAX
;   RSI, RDI are NON-volatile in Win64, so every function that
;   uses them (implicitly, through the string instructions)
;   saves and restores them.
;   The direction flag is cleared with CLD before use.
;
;   long long strLength64   (const char* s)
;   long long strCopy64     (char* dst, const char* src)
;   long long strCompare64  (const char* a, const char* b)
;   long long strReverse64  (char* s)
;   long long strToUpper64  (char* s)
;   long long strFind64     (const char* text, const char* pattern)
;   long long strCountChar64(const char* s, long long ch)

bits 64
default rel

section .text

global strLength64
global strCopy64
global strCompare64
global strReverse64
global strToUpper64
global strFind64
global strCountChar64


; ---------------------------------------------------------
; strLength64(s)
; RAX = number of characters before the NULL terminator
; uses  REPNE SCASB  (scan for AL = 0)
; ---------------------------------------------------------
strLength64:

    push rdi

    mov rdi, rcx            ; RDI = string
    xor eax, eax            ; AL  = 0  (byte to look for)
    mov rcx, -1             ; maximum count
    cld
    repne scasb             ; scan until [RDI] == AL

    not rcx                 ; RCX = n + 1  (includes the NULL)
    dec rcx                 ; RCX = n
    mov rax, rcx

    pop rdi
    ret


; ---------------------------------------------------------
; strCopy64(dst, src)
; copies src (including the NULL) into dst
; RAX = number of characters copied (without the NULL)
; uses  LODSB / STOSB
; ---------------------------------------------------------
strCopy64:

    push rsi
    push rdi

    mov rdi, rcx            ; destination
    mov rsi, rdx            ; source
    xor r8d, r8d            ; count = 0
    cld

.copy:
    lodsb                   ; AL = [RSI++]
    stosb                   ; [RDI++] = AL
    test al, al
    jz .done
    inc r8
    jmp .copy

.done:
    mov rax, r8

    pop rdi
    pop rsi
    ret


; ---------------------------------------------------------
; strCompare64(a, b)
; RAX =  0 if equal
;        1 if a > b   (first different byte of a is larger)
;       -1 if a < b
; uses  CMPSB
; ---------------------------------------------------------
strCompare64:

    push rsi
    push rdi

    mov rsi, rcx            ; a
    mov rdi, rdx            ; b
    cld

.next:
    cmpsb                   ; compare [RSI] with [RDI], advance both
    jne .different
    cmp byte [rsi - 1], 0   ; equal bytes: was it the terminator?
    jne .next

    xor eax, eax            ; strings are equal
    jmp .done

.different:
    jb .smaller             ; unsigned compare of the bytes
    mov rax, 1
    jmp .done

.smaller:
    mov rax, -1

.done:
    pop rdi
    pop rsi
    ret


; ---------------------------------------------------------
; strReverse64(s)
; reverses the string in place
; RAX = length of the string
; ---------------------------------------------------------
strReverse64:

    mov rdx, rcx            ; RDX = s

.find_end:
    cmp byte [rdx], 0
    je .got_end
    inc rdx
    jmp .find_end

.got_end:
    mov r8, rdx
    sub r8, rcx             ; R8 = length  (returned)
    dec rdx                 ; RDX -> last character

.swap:
    cmp rcx, rdx            ; left >= right ?  finished
    jae .done

    mov al,  [rcx]
    mov r9b, [rdx]
    mov [rcx], r9b
    mov [rdx], al

    inc rcx
    dec rdx
    jmp .swap

.done:
    mov rax, r8
    ret


; ---------------------------------------------------------
; strToUpper64(s)
; converts a-z to A-Z in place
; RAX = number of characters that were changed
; uses  LODSB / STOSB
; ---------------------------------------------------------
strToUpper64:

    push rsi
    push rdi

    mov rsi, rcx            ; read pointer
    mov rdi, rcx            ; write pointer
    xor r8d, r8d            ; changed = 0
    cld

.loop:
    lodsb
    test al, al
    jz .done

    cmp al, 'a'
    jb .store
    cmp al, 'z'
    ja .store

    sub al, 32              ; 'a' - 'A' = 32
    inc r8

.store:
    stosb
    jmp .loop

.done:
    mov rax, r8

    pop rdi
    pop rsi
    ret


; ---------------------------------------------------------
; strFind64(text, pattern)
; RAX = index of the first occurrence of pattern in text,
;       or -1 when it is not present.
;       (empty pattern -> 0)
; ---------------------------------------------------------
strFind64:

    push rsi
    push rdi

    mov r8, rcx             ; start of text
    mov r9, rcx             ; current start position

.try_position:
    mov rsi, r9             ; text pointer
    mov rdi, rdx            ; pattern pointer

.match:
    mov al, [rdi]
    test al, al
    jz .found               ; whole pattern matched

    cmp al, [rsi]
    jne .advance

    inc rsi
    inc rdi
    jmp .match

.advance:
    cmp byte [r9], 0        ; reached the end of the text ?
    je .not_found
    inc r9
    jmp .try_position

.found:
    mov rax, r9
    sub rax, r8
    jmp .done

.not_found:
    mov rax, -1

.done:
    pop rdi
    pop rsi
    ret


; ---------------------------------------------------------
; strCountChar64(s, ch)
; RAX = how many times the character (low byte of RDX) occurs
; uses  LODSB
; ---------------------------------------------------------
strCountChar64:

    push rsi

    mov rsi, rcx
    xor r8d, r8d            ; count = 0
    cld

.loop:
    lodsb
    test al, al
    jz .done
    cmp al, dl
    jne .loop
    inc r8
    jmp .loop

.done:
    mov rax, r8

    pop rsi
    ret
