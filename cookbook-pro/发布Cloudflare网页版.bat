@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Please install Node.js 20 or later. & pause & exit /b 1)
echo FIRST WEB DEPLOY ONLY. Confirm that cookbook-pro-cloud is a new independent Worker.
echo Do not use this script after an APK has been published; use the protected CI release workflow instead.
set /p proceed=Type YES to proceed: 
if /i not "%proceed%"=="YES" exit /b 1
call npm run check || goto failed
call npm test || goto failed
call npx --yes wrangler@4.50.0 login || goto failed
call npx --yes wrangler@4.50.0 deploy --config wrangler.jsonc || goto failed
echo Check the actual HTTPS URL printed by Wrangler, then visit /install.html.
pause
exit /b 0
:failed
echo Deployment did not complete. Review the error above.
pause
exit /b 1
