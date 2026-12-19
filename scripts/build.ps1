$ErrorActionPreference='Stop'
& ./scripts/test.ps1
node scripts/demo.mjs
if ($LASTEXITCODE) {throw 'Dataset generation failed'}
New-Item -ItemType Directory target/release | Out-Null
Copy-Item target/*.jar,release/*,demo-data target/release -Recurse
Push-Location target/release
Get-ChildItem -Recurse -File | ForEach-Object { "$( (Get-FileHash $_.FullName).Hash )  $((Resolve-Path -Relative $_.FullName).Substring(2).Replace('\','/'))" } | Set-Content SHA256SUMS.txt -Encoding ascii
Pop-Location
Compress-Archive target/release/* target/ReconcileX-v1.0.0.zip