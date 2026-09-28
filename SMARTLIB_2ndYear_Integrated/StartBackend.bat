@echo off
title SMARTLIB Backend
cd /d C:\SMARTLIB_2ndYear_Integrated

echo.
echo =========================================
echo       SMARTLIB BACKEND STARTING
echo =========================================
echo.

set "PATH=C:\msys64\ucrt64\bin;%PATH%"

echo Compiling backend...
echo.

"C:\msys64\ucrt64\bin\g++.exe" -std=c++17 ^
Backend/main.cpp ^
Backend/Library.cpp ^
Backend/Book.cpp ^
Backend/Member.cpp ^
PL/ArrayLibrary.cpp ^
PL/LinkedListLibrary.cpp ^
COA/add.o ^
COA/subtract.o ^
COA/multiply.o ^
COA/compare.o ^
COA/control_unit.o ^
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