@echo off
chcp 65001 >nul
title SpeakMate AI
cd /d "%~dp0"

echo Đang chuẩn bị SpeakMate, chờ khoảng nửa phút...
call npm.cmd --prefix frontend run build || goto failed
call npm.cmd --prefix backend run build || goto failed

start "" /b cmd /c "ping -n 5 127.0.0.1 >nul & start http://localhost:3000"
echo Đang chạy ở http://localhost:3000. Đóng cửa sổ này để dừng.
call npm.cmd --prefix backend start

:failed
echo.
echo SpeakMate đã dừng. Nếu có lỗi, hãy chụp lại các dòng phía trên.
pause
