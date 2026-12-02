# Minimal local preview server for this static site (Windows PowerShell 5.1+).
# Usage:  powershell -ExecutionPolicy Bypass -File .\serve.ps1 [-Port 8000]
# Then open http://localhost:8000/ . Press Ctrl+C to stop.
param([int]$Port = 8000)

$root = (Resolve-Path $PSScriptRoot).Path
$types = @{
  ".html" = "text/html; charset=utf-8"; ".css" = "text/css; charset=utf-8"
  ".js" = "text/javascript; charset=utf-8"; ".json" = "application/json; charset=utf-8"
  ".csv" = "text/csv; charset=utf-8"; ".svg" = "image/svg+xml"; ".png" = "image/png"
  ".jpg" = "image/jpeg"; ".ico" = "image/x-icon"; ".txt" = "text/plain; charset=utf-8"
}

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Serving $root at http://localhost:$Port/  (Ctrl+C to stop)"

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart("/")
      if ($rel -eq "" -or $rel.EndsWith("/")) { $rel += "index.html" }
      $path = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $path.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $path -PathType Leaf)) {
        $res.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes("404 Not Found")
      } else {
        $ext = [IO.Path]::GetExtension($path).ToLower()
        $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { "application/octet-stream" }
        $bytes = [IO.File]::ReadAllBytes($path)
      }
      $res.ContentLength64 = $bytes.Length
      if ($ctx.Request.HttpMethod -ne "HEAD") { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
      Write-Host "$($res.StatusCode) /$rel"
    } catch {
      Write-Host "Error serving request: $($_.Exception.Message)"
    } finally { try { $res.Close() } catch {} }
  }
} finally { $listener.Stop() }
