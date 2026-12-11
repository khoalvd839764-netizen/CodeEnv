<#
.SYNOPSIS
    Pre-flight check for Hardware Virtualization and WSL2 on Windows.
.DESCRIPTION
    Verifies whether CPU virtualization is enabled and WSL2 is installed/configured.
    Optionally attempts to install/enable WSL2 when -AutoFix is specified (requires Administrator privileges).
.PARAMETER AutoFix
    If specified and running as Administrator, runs `wsl --install --no-distribution` when WSL2 is missing.
#>

[CmdletBinding()]
param(
    [switch]$AutoFix
)

$ErrorActionPreference = "Stop"

function Test-IsAdmin {
    $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($identity)
    return $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

Write-Output "[check_wsl2] Checking hardware virtualization support..."

$hypervisorPresent = $false
$virtEnabled = $false

try {
    $cs = Get-CimInstance -ClassName Win32_ComputerSystem -ErrorAction Stop
    $hypervisorPresent = [bool]$cs.HypervisorPresent
} catch {
    Write-Warning "[check_wsl2] Could not query Win32_ComputerSystem: $_"
}

try {
    $cpu = Get-CimInstance -ClassName Win32_Processor -ErrorAction Stop | Select-Object -First 1
    $virtEnabled = [bool]$cpu.VirtualizationFirmwareEnabled
} catch {
    Write-Warning "[check_wsl2] Could not query Win32_Processor: $_"
}

if (-not $hypervisorPresent -and -not $virtEnabled) {
    Write-Error "[check_wsl2] Hardware virtualization (VT-x / AMD-V) appears disabled in BIOS/UEFI. Please enable it in firmware settings before installing Docker Desktop."
    exit 2
}

Write-Output "[check_wsl2] Hardware virtualization OK (HypervisorPresent=$hypervisorPresent, FirmwareEnabled=$virtEnabled)."
Write-Output "[check_wsl2] Checking WSL2 status..."

$wslCmd = Get-Command wsl.exe -ErrorAction SilentlyContinue
$wslReady = $false

if ($null -ne $wslCmd) {
    $null = & wsl.exe --status 2>&1
    if ($LASTEXITCODE -eq 0) {
        $wslReady = $true
    }
}

if ($wslReady) {
    Write-Output "[check_wsl2] WSL2 is installed and ready."
    exit 0
}

Write-Warning "[check_wsl2] WSL2 is not installed or not configured."

if (-not $AutoFix) {
    Write-Error "[check_wsl2] WSL2 prerequisite missing. Run with -AutoFix as Administrator or execute 'wsl --install --no-distribution'."
    exit 1
}

if (-not (Test-IsAdmin)) {
    Write-Error "[check_wsl2] -AutoFix requires Administrator privileges (UAC elevation)."
    exit 3
}

Write-Output "[check_wsl2] Installing WSL2 (without default distribution)..."
& wsl.exe --install --no-distribution
if ($LASTEXITCODE -ne 0) {
    Write-Error "[check_wsl2] 'wsl --install --no-distribution' failed with exit code $LASTEXITCODE."
    exit $LASTEXITCODE
}

Write-Output "[check_wsl2] WSL2 installation completed. A system reboot may be required before starting Docker Desktop."
exit 0
