@echo off
title SMARTLIB Backend
cd /d "%~dp0"

echo.
echo =========================================
echo       SMARTLIB BACKEND STARTING
echo =========================================
echo.


set "PATH=C:\msys64\ucrt64\bin;%PATH%"

echo Closing any existing SmartLib backend process...
taskkill /F /IM SmartLibServer.exe >nul 2>&1
ping 127.0.0.1 -n 2 >nul

echo Re-assembling COA assembly files...
nasm -f win64 COA/control_unit.asm -o COA/control_unit.o
nasm -f win64 COA/pipeline.asm -o COA/pipeline.o
nasm -f win64 COA/booth.asm -o COA/booth.o
nasm -f win64 COA/strings.asm -o COA/strings.o
nasm -f win64 COA/add.asm -o COA/add.o
nasm -f win64 COA/subtract.asm -o COA/subtract.o
nasm -f win64 COA/multiply.asm -o COA/multiply.o
nasm -f win64 COA/compare.asm -o COA/compare.o

echo.
echo Compiling backend...
echo.

g++ -std=c++17 ^
Backend/main.cpp ^
Backend/Library.cpp ^
Backend/Book.cpp ^
Backend/Member.cpp ^
Backend/COAService.cpp ^
Backend/StackQueueService.cpp ^
PL/ArrayLibrary.cpp ^
PL/LinkedListLibrary.cpp ^
PL/HashTableLibrary.cpp ^
COA/add.o ^
COA/subtract.o ^
COA/multiply.o ^
COA/compare.o ^
COA/control_unit.o ^
COA/pipeline.o ^
COA/booth.o ^
COA/strings.o ^
-lws2_32 ^
-o Backend/SmartLibServer.exe

if errorlevel 1 (
    echo.
    echo =========================================
    echo COMPILATION FAILED
    echo =========================================
    echo.
    pause
    exit /b
)

echo.
echo =========================================
echo COMPILATION SUCCESSFUL
echo =========================================
echo.
echo Starting SmartLib backend...
echo.
echo Backend: http://localhost:8080
echo.
echo KEEP THIS WINDOW OPEN.
echo =========================================
echo.

Backend\SmartLibServer.exe

echo.
echo Backend stopped.
pause