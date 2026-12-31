param([Parameter(Mandatory=$true)][string]$Etapa)
$ErrorActionPreference = 'Stop'
$env:BARBEROS_API_URL = 'https://api.example.invalid'
$destino = Join-Path $PSScriptRoot '../../docs/ux-refinement/evidencia'
New-Item -ItemType Directory -Force $destino | Out-Null
Push-Location (Join-Path $PSScriptRoot '..')
try {
  node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/*.test.cjs *> (Join-Path $destino "$Etapa-tests.txt")
  if ($LASTEXITCODE -ne 0) { throw "Fallaron tests: $Etapa" }
  foreach ($check in @('typecheck', 'lint', 'build')) {
    npm run $check *> (Join-Path $destino "$Etapa-$check.txt")
    if ($LASTEXITCODE -ne 0) { throw "Falló ${check}: $Etapa" }
  }
  Write-Output "${Etapa}: tests, typecheck, lint y build aprobados."
} finally { Pop-Location }
