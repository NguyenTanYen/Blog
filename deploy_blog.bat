@echo off
title Deploy Blog Việt to GitHub & Vercel
cd /d "D:\Blog_viet"

echo ==========================================
echo   Blog Việt - Auto Deploy Script
echo ==========================================
echo.

:: Kiểm tra thư mục dự án
if not exist .git (
    echo [INFO] Khởi tạo repository Git mới...
    git init
    echo   ✓ git init completed
) else (
    echo [INFO] Repository Git đã tồn tại.
)

echo.
echo =====================[
echo   Bước 1: Add files
echo =====================
echo   Chỉ thêm file nguồn (không bao gồm .env, node_modules, dist)

:: Add file quan trọng cho deploy
git add src/ supabase/ package.json package-lock.json vite.config.ts tsconfig.json vercel.json .gitignore 2>nul

:: Kiểm tra có file nào add thành công không
git status --short 2>nul | findstr /R "^ M" >nul
if errorlevel 1 (
    echo   ⚠ Không có file nào được thay đổi hoặc add.
    echo   Bạn có thể cần add thủ công: git add . (chỉ add file nguồn)
) else (
    echo   ✓ Da add xong %git status --short 2>nul% file(s)
)

echo.
echo =====================[
echo   Bước 2: Commit
echo =====================
set /p commitMsg="   Nhap thong diep commit (mac dinh: 'Blog v1'): "
if "%commitMsg%"=="" set commitMsg="Blog v1"
git commit -m "%commitMsg%"
echo   ✓ Commit completed: %commitMsg%

echo.
echo =====================[
echo   Bước 3: Push to GitHub
echo =====================
echo   Kiem tra remote origin...
git remote -v 2>nul | findstr "origin" >nul
if errorlevel 1 (
    echo.
    echo [CAU CA] Chua co remote origin! Veu cau them remote truoc.
    echo.
    echo   Cau lenh ho tro:
    echo   git remote add origin https://github.com/USERNAME/RepoName.git
    echo.
    read -p "   Nhan EN de tiep hay CTRL+C de thoat..."
    exit /b 1
)

echo   Dang push len GitHub...
git push -u origin main
if errorlevel 0 (
    echo   ✓ Push completed successfully!
) else (
    echo   ⚠ Push that bai. Kiem tra tai khoan GitHub va ket noi internet.
)

echo.
echo ==========================================
echo   HOAN THANH!
echo ==========================================
echo.
echo   Lang nghe treo tai:
echo   - Vercel: https://vercel.com
echo   - GitHub: https://github.com/NguyenTanYen/Blog
echo.
echo   De deploy tiep len Vercel:
echo   1. Đăng nhap https://vercel.com bang Tai khoan GitHub
echo   2. Add New Project -> chon repo NguyenTanYen/Blog
echo   3. Khoi tao bien moi truong (Environment Variables):
echo      VITE_SUPABASE_URL = <URL project Supabase>
echo      VITE_SUPABASE_ANON_KEY = <Anon key tu Supabase>
echo   4. Click Deploy
echo.
pause