@echo off
setlocal
cd /d "%~dp0"

where powershell >nul 2>nul
if not errorlevel 1 (
  powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/' -TimeoutSec 2; if ($r.Content -match 'Kitter\.io') { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>nul
  if not errorlevel 1 (
    echo Kitter.io ya esta funcionando.
    start "" "http://localhost:3000"
    exit /b 0
  )
)

where node >nul 2>nul
if errorlevel 1 (
  echo No encuentro Node.js. Instala Node.js 24 o superior y vuelve a abrir este archivo.
  pause
  exit /b 1
)

if not exist "node_modules\ws\package.json" (
  where pnpm >nul 2>nul
  if errorlevel 1 (
    where corepack >nul 2>nul
    if errorlevel 1 (
      echo No encuentro pnpm ni Corepack para instalar las dependencias.
      pause
      exit /b 1
    )
    call corepack pnpm install --node-linker=hoisted --store-dir .pnpm-store
  ) else (
    call pnpm install --node-linker=hoisted --store-dir .pnpm-store
  )
  if errorlevel 1 (
    echo No se pudieron instalar las dependencias.
    pause
    exit /b 1
  )
)

echo Kitter.io se esta iniciando...
start "Kitter.io - servidor" cmd /k node server.js
powershell -NoProfile -Command "$until = (Get-Date).AddSeconds(30); do { try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:3000/' -TimeoutSec 1; if ($r.Content -match 'Kitter\.io') { exit 0 } } catch {}; Start-Sleep -Milliseconds 500 } while ((Get-Date) -lt $until); exit 1" >nul 2>nul
if errorlevel 1 (
  echo El servidor no respondio. Mira la ventana "Kitter.io - servidor" para ver el error.
  pause
  exit /b 1
)
start "" "http://localhost:3000"
