param([string]$Folder='target/release')
Get-Content "$Folder/SHA256SUMS.txt" | ForEach-Object {
 $hash,$path=$_ -split '  ',2
 if ((Get-FileHash "$Folder/$path").Hash -ne $hash){throw "Mismatch $path"}
}
Write-Output 'Checksums PASS'