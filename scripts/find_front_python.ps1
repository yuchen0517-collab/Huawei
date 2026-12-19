# 找出一个「Windows 防火墙已经允许入站」的 Python 解释器，供局域网转发模式使用。
# 输出一行可执行文件路径；找不到时什么也不输出并退出 1。
#
# 不能只看防火墙规则：有的 Python 启动器（python.exe shim）会再拉起另一个
# 可执行文件（例如 pythoncore-X.Y/python.exe），真正监听的是后者，规则不匹配。
# 所以这里还会运行一次 Python，确认 sys.executable 与规则里的程序路径一致。

$ErrorActionPreference = 'SilentlyContinue'

$currentProfiles = @()
foreach ($profile in Get-NetConnectionProfile) {
    switch ([string]$profile.NetworkCategory) {
        'DomainAuthenticated' { $currentProfiles += 'Domain' }
        default { $currentProfiles += [string]$profile.NetworkCategory }
    }
}
if (-not $currentProfiles) { $currentProfiles = @('Public', 'Private', 'Domain') }

$apps = Get-NetFirewallApplicationFilter | Where-Object {
    $_.Program -and $_.Program -match 'python[0-9.]*\.exe$'
}

$seen = @{}
foreach ($app in $apps) {
    $program = $app.Program
    if ($seen.ContainsKey($program)) { continue }
    $seen[$program] = $true
    if (-not (Test-Path -LiteralPath $program -PathType Leaf)) { continue }

    $rules = @($app | Get-NetFirewallRule)
    $usable = $null
    foreach ($rule in $rules) {
        if ($rule.Direction -ne 'Inbound') { continue }
        if ($rule.Action -ne 'Allow') { continue }
        if (-not $rule.Enabled) { continue }

        $ruleProfiles = [string]$rule.Profile
        if ($ruleProfiles -ne 'Any') {
            $matched = $false
            foreach ($current in $currentProfiles) {
                if ($ruleProfiles -match [regex]::Escape($current)) { $matched = $true; break }
            }
            if (-not $matched) { continue }
        }

        $portFilter = $rule | Get-NetFirewallPortFilter
        if ([string]$portFilter.Protocol -notin @('TCP', 'Any')) { continue }
        if ([string]$portFilter.LocalPort -ne 'Any') { continue }

        $addrFilter = $rule | Get-NetFirewallAddressFilter
        if ($addrFilter.RemoteAddress -and -not ($addrFilter.RemoteAddress -contains 'Any')) { continue }

        $usable = $rule
        break
    }
    if (-not $usable) { continue }

    # 真正监听的必须是规则里这个可执行文件，而不是它拉起的另一个 Python
    $sysExe = & $program -c "import sys, http.server; print(sys.executable)" 2>$null
    if ($LASTEXITCODE -ne 0 -or -not $sysExe) { continue }
    $sysExe = ([string]$sysExe).Trim()
    if (-not $sysExe) { continue }
    try {
        $left = [System.IO.Path]::GetFullPath($sysExe).ToLowerInvariant()
        $right = [System.IO.Path]::GetFullPath($program).ToLowerInvariant()
    } catch {
        continue
    }
    if ($left -ne $right) { continue }

    Write-Output $program
    exit 0
}

exit 1
