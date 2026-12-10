param([string]$JobPath)
$ErrorActionPreference = 'Stop'
$job = Get-Content -Raw -Encoding UTF8 $JobPath | ConvertFrom-Json

$voice = New-Object -ComObject SAPI.SpVoice
if ($job.voice) {
  foreach ($v in $voice.GetVoices()) {
    if ($v.GetDescription() -like "*$($job.voice)*") { $voice.Voice = $v; break }
  }
}

$stream = New-Object -ComObject SAPI.SpFileStream
$stream.Format.Type = 22          # 22 kHz 16-bit mono，够语音用，体积也小
$stream.Open([string]$job.out, 3, $false)   # 3 = SSFM_CREATE_ALWAYS
$voice.AudioOutputStream = $stream
if ($null -ne $job.rate) { $voice.Rate = [Math]::Max(-10, [Math]::Min(10, [int]$job.rate)) }

$text = [string]$job.text
if ($null -ne $job.pitch -and [int]$job.pitch -ne 0) {
  # SAPI XML：一个 <pitch> 元素套住整段文本；失败时退回纯文本，不让合成整条挂掉
  try {
    $escaped = [System.Security.SecurityElement]::Escape($text)
    $voice.Speak("<pitch absmiddle=""$([int]$job.pitch)""/>" + $escaped, 8)
  } catch {
    $voice.Speak($text, 0)
  }
} else {
  $voice.Speak($text, 0)
}

$stream.Close()
Write-Output ("OK " + (Get-Item ([string]$job.out)).Length)
