@echo off
cd /d "%~dp0"
if not exist database.sqlite (
  echo Seeding database...
  node server/seed.js
)
echo Starting server...
node server/index.js
pause
