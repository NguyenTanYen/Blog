@echo off
title Deploy Blog Viet to GitHub & Vercel
cd /d "D:\Blog_viet"

echo ==========================================
echo   Blog Viet - Auto Deploy Script
echo ==========================================
echo.

:: Kiem tra thu muc du an
if not exist .git (
    echo [INFO] Khoi tao repository Git moi...
    git init
    echo    [OK] git init completed
) else (
    echo [INFO] Repository Git da ton tai.
)

echo.
echo =====================[
echo   Buoc 1: Add files
echo =====================
echo   Chi them file nguon (khong bao gom .env, node_modules, dist)

:: Add file quan trong cho deploy
git add src/ supabase/ package.json package-lock.json vite.config.ts tsconfig.json vercel.json .gitignore index.html public/ 2>nul

:: Kiem tra co file nao add thanh cong khong
git status --short > nul 2>&1
if errorlevel 1 (
    echo    [WARN] Khong co file nao duoc thay doi hoac add.
    echo    Ban co the can add thu cong: git add . (chi add file nguon)
) else (
    echo    [OK] Da add xong cac file can thiet
)

echo.
echo =====================[
echo   Buoc 2: Commit
echo =====================
set "commitMsg="
set /p commitMsg="   Nhap thong diep commit (mac dinh: 'Blog v1'): "
if "%commitMsg%"=="" set "commitMsg=Blog v1"
git commit -m "%commitMsg%"
echo    [OK] Commit completed: %commitMsg%

echo.
echo =====================[
echo   Buoc 3: Push to GitHub
echo =====================
echo   Kiem tra remote origin...
git remote -v 2>nul | findstr "origin" >nul
if errorlevel 1 (
    echo.
    echo [ERROR] Chua co remote origin! Vui long them remote truoc.
    echo.
    echo   Lenh ho tro:
    echo   git remote add origin https://github.com/USERNAME/RepoName.git
    echo.
    pause
    exit /b 1
)

echo   Dang push len GitHub...
git push -u origin main
if errorlevel 0 (
    echo    [OK] Push completed successfully!
) else (
    echo    [ERROR] Push that bai. Kiem tra tai khoan GitHub va ket noi internet.
    echo    Co the can chay: git pull origin main --allow-unrelated-histories
)

echo.
echo ==========================================
echo   HOAN THANH!
echo ==========================================
echo.
echo   Tiep theo:
echo   - Vercel: https://vercel.com
echo   - GitHub: https://github.com/NguyenTanYen/Blog
echo.
echo   De deploy len Vercel:
echo   1. Dang nhap https://vercel.com bang tai khoan GitHub
echo   2. Add New Project -> chon repo NguyenTanYen/Blog
echo   3. Khoi tao bien moi truong (Environment Variables):
echo      VITE_SUPABASE_URL = ^<URL project Supabase^>
echo      VITE_SUPABASE_ANON_KEY = ^<Anon key tu Supabase^>
echo   4. Click Deploy
echo.
pause