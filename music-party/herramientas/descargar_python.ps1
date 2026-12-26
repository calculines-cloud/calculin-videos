# Descarga Python oficial (paquete de la Python Software Foundation en nuget.org) dentro de la carpeta de la aplicacion.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$raiz = Split-Path -Parent $PSScriptRoot
$zip = Join-Path $raiz 'python-descarga.zip'
$tmp = Join-Path $raiz 'python-descarga'
$huella = 'EA7541C98F77B6F344460B88DB6E677573069979BCBF0BA18747CC2C125ABA25'
try {
    Invoke-WebRequest -UseBasicParsing 'https://api.nuget.org/v3-flatcontainer/python/3.13.9/python.3.13.9.nupkg' -OutFile $zip
    if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $huella) { throw 'El archivo descargado no es el esperado.' }
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
    $destino = Join-Path $raiz 'runtime'
    if (Test-Path $destino) { Remove-Item -Recurse -Force $destino }
    Move-Item (Join-Path $tmp 'tools') $destino
} catch {
    Write-Host "  $($_.Exception.Message)"
    exit 1
} finally {
    Remove-Item -Recurse -Force $zip, $tmp -ErrorAction SilentlyContinue
}
