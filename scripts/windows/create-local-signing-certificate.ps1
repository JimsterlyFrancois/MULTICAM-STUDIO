# MULTICAM-STUDIO — local Windows code-signing certificate helper
# IMPORTANT: This creates a SELF-SIGNED certificate for controlled testing only.
# It is NOT trusted by Windows or other PCs by default and is NOT a public CA certificate.
# Run locally on the Windows PC that will retain the private key. Never upload the PFX to GitHub.

$ErrorActionPreference = "Stop"

if (-not $IsWindows -and $env:OS -ne "Windows_NT") {
    throw "This script must be run on Windows PowerShell."
}

$subject = "CN=MULTICAM-STUDIO Local Test Signing"
$outDir = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "MULTICAM-STUDIO-Signing"
$pfxPath = Join-Path $outDir "MULTICAM-STUDIO-Local-Test-Signing.pfx"
$cerPath = Join-Path $outDir "MULTICAM-STUDIO-Local-Test-Signing.cer"

if (Test-Path $pfxPath) {
    throw "A PFX already exists at $pfxPath. Move it securely or back it up before creating another. Nothing was overwritten."
}

New-Item -ItemType Directory -Path $outDir -Force | Out-Null
$password = Read-Host "Create a strong password for the PFX (store it separately)" -AsSecureString
if ($password.Length -lt 12) {
    throw "Use a PFX password of at least 12 characters. No certificate was created."
}

$cert = New-SelfSignedCertificate `
    -Subject $subject `
    -Type CodeSigningCert `
    -CertStoreLocation "Cert:\CurrentUser\My" `
    -KeyAlgorithm RSA `
    -KeyLength 3072 `
    -HashAlgorithm SHA256 `
    -KeyExportPolicy Exportable `
    -KeyUsage DigitalSignature `
    -NotAfter (Get-Date).AddYears(2)

try {
    Export-PfxCertificate -Cert $cert -FilePath $pfxPath -Password $password -ChainOption EndEntityCertOnly | Out-Null
    Export-Certificate -Cert $cert -FilePath $cerPath -Type CERT | Out-Null
    $acl = Get-Acl $outDir
    $acl.SetAccessRuleProtection($true, $false)
    $identity = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule($identity, "FullControl", "ContainerInherit,ObjectInherit", "None", "Allow")
    $acl.SetAccessRule($rule)
    Set-Acl -Path $outDir -AclObject $acl

    Write-Host ""
    Write-Host "Certificate created locally."
    Write-Host "PFX (PRIVATE KEY — KEEP SECRET): $pfxPath"
    Write-Host "CER (PUBLIC CERTIFICATE):       $cerPath"
    Write-Host "Thumbprint: $($cert.Thumbprint)"
    Write-Host "Validity ends: $($cert.NotAfter)"
    Write-Host ""
    Write-Warning "Self-signed only: Windows will still show an untrusted publisher on other PCs unless the public certificate is deliberately trusted there. Do not distribute this as a publicly trusted release certificate."
    Write-Warning "Keep the PFX and password separate. Never commit, upload, email, or attach the PFX to GitHub."
}
catch {
    Remove-Item -LiteralPath $pfxPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $cerPath -Force -ErrorAction SilentlyContinue
    throw
}
finally {
    $password = $null
}
