param( [Parameter(Position=0)] [string]$Command = "help" )
Set-Location $PSScriptRoot

function Write-Info($m) {
    Write-Host "  $m" -ForegroundColor Cyan
}
function Write-OK($m) {
    Write-Host "  OK: $m" -ForegroundColor Green
}
function Write-NG($m) {
    Write-Host "  NG: $m" -ForegroundColor Red
}
function Assert-Docker {
    docker info 2>&1 | Out-Null
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Docker Desktop が起動していません"
        exit 1
    }
}

if ($Command -eq "up") {
    Write-Info "Docker 起動..."
    docker compose up -d
    if ($LASTEXITCODE -ne 0) {
        Write-NG "起動失敗"; exit 1
    }
    Write-OK "起動完了"
}
elseif ($Command -eq "down") { docker compose down }
elseif ($Command -eq "ps")   { docker compose ps }
elseif ($Command -eq "logs") { docker compose logs -f }
elseif ($Command -eq "install") {
    Assert-Docker
    Write-Info "[1/2] extension npm install..."
    docker compose exec -w /workspace/extension node npm install
    if ($LASTEXITCODE -ne 0) {
        Write-NG "extension install 失敗"; exit 1
    }
    Write-Info "[2/2] webview npm install..."
    docker compose exec -w /workspace/extension/webview node npm install
    if ($LASTEXITCODE -ne 0) {
        Write-NG "webview install 失敗"; exit 1
    }
    Write-OK "インストール完了"
}
elseif ($Command -eq "build-wasm") {
    Assert-Docker
    Write-Info "Wasm build..."
    docker compose exec -w /workspace/wasm rust wasm-pack build --target web --out-dir ../extension/webview/src/wasm/pkg
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Wasm build 失敗"; exit 1
    }
    Write-OK "Wasm build 完了"
}
elseif ($Command -eq "build-webview") {
    Assert-Docker
    Write-Info "Webview build..."
    docker compose exec -w /workspace/extension/webview node npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Webview build 失敗"; exit 1
    }
    Write-OK "Webview build 完了"
}
elseif ($Command -eq "build-ext") {
    Assert-Docker
    Write-Info "Extension compile..."
    docker compose exec -w /workspace/extension node npm run compile
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Extension compile 失敗"; exit 1
    }
    Write-OK "Extension compile 完了"
}
elseif ($Command -eq "build") {
    Assert-Docker
    Write-Info "[1/3] Wasm..."
    docker compose exec -w /workspace/wasm rust wasm-pack build --target web --out-dir ../extension/webview/src/wasm/pkg
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Wasm 失敗"; exit 1
    }
    Write-Info "[2/3] Webview..."
    docker compose exec -w /workspace/extension/webview node npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Webview 失敗"; exit 1
    }
    Write-Info "[3/3] Extension..."
    docker compose exec -w /workspace/extension node npm run compile
    if ($LASTEXITCODE -ne 0) {
        Write-NG "Extension 失敗"; exit 1
    }
    Write-OK "全 build 完了"
}
elseif ($Command -eq "test") {
    Assert-Docker
    docker compose exec -w /workspace/wasm rust cargo test
    docker compose exec -w /workspace/extension node npm test
}
elseif ($Command -eq "package") {
    Assert-Docker
    Write-Info "[1/4] Wasm build..."
    docker compose exec -w /workspace/wasm rust wasm-pack build --target web --out-dir ../extension/webview/src/wasm/pkg
    if ($LASTEXITCODE -ne 0) { Write-NG "Wasm 失敗"; exit 1 }

    Write-Info "[2/4] Webview build..."
    docker compose exec -w /workspace/extension/webview node npm run build
    if ($LASTEXITCODE -ne 0) { Write-NG "Webview 失敗"; exit 1 }

    Write-Info "[3/4] Extension compile..."
    docker compose exec -w /workspace/extension node npm run compile
    if ($LASTEXITCODE -ne 0) { Write-NG "Extension compile 失敗"; exit 1 }

    Write-Info "[4/4] VSIX パッケージング..."
    docker compose exec -w /workspace/extension node npx vsce package --no-dependencies
    if ($LASTEXITCODE -ne 0) { Write-NG "VSIX 作成失敗"; exit 1 }

    $vsix = Get-ChildItem -Path "extension" -Filter "*.vsix" | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    Write-OK "VSIX 作成完了: $($vsix.Name)"
    Write-Host "  インストール: code --install-extension extension\$($vsix.Name)" -ForegroundColor Yellow
}
elseif ($Command -eq "dev") {
    Assert-Docker
    Write-Info "Dev server: http://localhost:5173"
    docker compose exec -w /workspace/extension/webview node npm run dev
}
elseif ($Command -eq "shell-node") {
    Assert-Docker
    docker compose exec node bash
}
elseif ($Command -eq "shell-rust") {
    Assert-Docker
    docker compose exec rust bash
}
elseif ($Command -eq "help") {
    Write-Host ""
    Write-Host "  AI Agent Config Generator" -ForegroundColor Cyan
    Write-Host "  Usage: .\make.ps1 [command]" -ForegroundColor White
    Write-Host ""
    Write-Host "  up / down / ps / logs"
    Write-Host "  install      - npm install (first time)"
    Write-Host "  build        - Wasm + Webview + Extension"
    Write-Host "  build-wasm / build-webview / build-ext"
    Write-Host "  dev          - Webview hot-reload server"
    Write-Host "  test / package"
    Write-Host "  shell-node / shell-rust"
    Write-Host ""
}
else {
    Write-NG "Unknown command: $Command"
    exit 1
}
