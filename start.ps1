#!/usr/bin/env pwsh
#Requires -Version 5.1

param(
    [switch]$RunMigrations
)

$ErrorActionPreference = 'Stop'

function Require-Command {
    param([string]$Name)
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command '$Name' is not available in PATH."
    }
}

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$backendDir = Join-Path $repoRoot 'backend'
$frontendDir = Join-Path $repoRoot 'frontend'

if (-not (Test-Path $backendDir)) { throw "Missing backend directory: $backendDir" }
if (-not (Test-Path $frontendDir)) { throw "Missing frontend directory: $frontendDir" }

Require-Command -Name 'uv'
Require-Command -Name 'npm'
Require-Command -Name 'powershell'

$backendEnv = Join-Path $backendDir '.env'
$frontendEnv = Join-Path $frontendDir '.env.local'

if (-not (Test-Path $backendEnv)) {
    Write-Warning "Missing backend/.env. Copy backend/.env.example to backend/.env and configure it first."
}

if (-not (Test-Path $frontendEnv)) {
    Write-Warning "Missing frontend/.env.local. Copy frontend/.env.example to frontend/.env.local and configure it first."
}

if ($RunMigrations) {
    Write-Host 'Running backend migrations (alembic upgrade head)...' -ForegroundColor Cyan
    & uv run --directory $backendDir alembic upgrade head
}

$backendCommand = "Set-Location '$backendDir'; uv run serve"
$frontendCommand = "Set-Location '$frontendDir'; npm run dev"

Write-Host 'Starting backend on http://localhost:8000 ...' -ForegroundColor Green
Start-Process powershell -ArgumentList @('-NoExit', '-Command', $backendCommand) | Out-Null

Write-Host 'Starting frontend on http://localhost:3000 ...' -ForegroundColor Green
Start-Process powershell -ArgumentList @('-NoExit', '-Command', $frontendCommand) | Out-Null

Write-Host ''
Write-Host 'Launched both services in separate windows.' -ForegroundColor Yellow
Write-Host 'Use -RunMigrations if you need to run alembic before startup.' -ForegroundColor Yellow
