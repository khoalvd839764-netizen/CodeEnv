<#
.SYNOPSIS
    Idempotently appends a directory to the Windows User PATH in HKCU\Environment.
.DESCRIPTION
    Checks for duplicate entries (case-insensitive, ignoring trailing slashes) before appending.
    Updates HKCU\Environment and broadcasts WM_SETTINGCHANGE so new terminals pick up the change.
.PARAMETER PathToAdd
    The directory path to append to User PATH.
#>

[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$PathToAdd
)

$ErrorActionPreference = "Stop"

function Normalize-DirPath {
    param([string]$P)
    return $P.Trim().TrimEnd('\', '/')
}

$targetNorm = Normalize-DirPath -P $PathToAdd
if ([string]::IsNullOrWhiteSpace($targetNorm)) {
    Write-Error "[add_path] PathToAdd cannot be empty."
    exit 1
}

$regPath = "HKCU:\Environment"
$currentUserPath = ""
try {
    $item = Get-ItemProperty -Path $regPath -Name "Path" -ErrorAction SilentlyContinue
    if ($null -ne $item -and $null -ne $item.Path) {
        $currentUserPath = [string]$item.Path
    }
} catch {
    $currentUserPath = [Environment]::GetEnvironmentVariable("Path", "User")
    if ($null -eq $currentUserPath) { $currentUserPath = "" }
}

$entries = @()
if (-not [string]::IsNullOrWhiteSpace($currentUserPath)) {
    $entries = $currentUserPath -split ';' | Where-Object { -not [string]::IsNullOrWhiteSpace($_) }
}

foreach ($entry in $entries) {
    if ((Normalize-DirPath -P $entry).Equals($targetNorm, [StringComparison]::OrdinalIgnoreCase)) {
        Write-Output "[add_path] Already present in User PATH: $targetNorm"
        exit 0
    }
}

$newEntries = $entries + $targetNorm
$newPathValue = ($newEntries -join ';')

# Set via .NET API which writes HKCU\Environment and broadcasts WM_SETTINGCHANGE
[Environment]::SetEnvironmentVariable("Path", $newPathValue, "User")

# Also broadcast WM_SETTINGCHANGE explicitly for immediate Explorer/shell refresh
if (-not ("Win32.NativeMethods" -as [type])) {
    Add-Type -Namespace Win32 -Name NativeMethods -MemberDefinition @"
[System.Runtime.InteropServices.DllImport("user32.dll", SetLastError = true, CharSet = System.Runtime.InteropServices.CharSet.Auto)]
public static extern System.IntPtr SendMessageTimeout(
    System.IntPtr hWnd,
    uint Msg,
    System.UIntPtr wParam,
    string lParam,
    uint fuFlags,
    uint uTimeout,
    out System.UIntPtr lpdwResult
);
"@
}

$HWND_BROADCAST = [IntPtr]0xffff
$WM_SETTINGCHANGE = 0x001A
$SMTO_ABORTIFHUNG = 0x0002
$result = [UIntPtr]::Zero
$null = [Win32.NativeMethods]::SendMessageTimeout(
    $HWND_BROADCAST,
    $WM_SETTINGCHANGE,
    [UIntPtr]::Zero,
    "Environment",
    $SMTO_ABORTIFHUNG,
    5000,
    [ref]$result
)

Write-Output "[add_path] Added to User PATH: $targetNorm"
exit 0
