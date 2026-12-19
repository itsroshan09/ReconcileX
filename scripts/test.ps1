$ErrorActionPreference='Stop'
node --test frontend/*.test.mjs
if ($LASTEXITCODE) {throw 'Frontend failed'}
mvn -B clean verify
if ($LASTEXITCODE) {throw 'Backend failed'}