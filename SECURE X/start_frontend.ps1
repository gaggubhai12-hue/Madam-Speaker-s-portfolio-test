$nodePath = Resolve-Path ".\.bin\node"
$env:PATH = "$nodePath;$env:PATH"
Write-Host "Starting Next.js Frontend on http://localhost:3000 ..."
cd ".\frontend"
& npm run dev
