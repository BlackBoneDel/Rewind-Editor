#!/usr/bin/env bash
# Makes diagnostic lines visible through GitHub's check annotations even when
# the log-storage host cannot be reached from the local development sandbox.
set -o pipefail
log_file="$(mktemp)"
trap 'rm -f "$log_file"' EXIT
"$@" 2>&1 | tee "$log_file"
status=${PIPESTATUS[0]}
if [ "$status" -ne 0 ]; then
  # Do not echo URL query strings that could carry temporary credentials.
  excerpt=$(grep -Ei '(^E:|error|fail|not found|unable|unavailable|forbidden|404|403)' "$log_file" | tail -n 15 | sed -E 's~https?://[^[:space:]]+~[URL omitida]~g' | tr '\n' ' ' | cut -c1-3000)
  if [ -z "$excerpt" ]; then excerpt=$(tail -n 10 "$log_file" | sed -E 's~https?://[^[:space:]]+~[URL omitida]~g' | tr '\n' ' ' | cut -c1-3000); fi
  excerpt=${excerpt//'%'/'%25'}
  excerpt=${excerpt//$'\r'/'%0D'}
  echo "::error title=Fallo de verificación::${excerpt:-Sin diagnóstico disponible}"
  # Separate failing test names from the generic tail, for actionable CI results.
  failures=$(sed -E $'s/\033\[[0-9;]*m//g' "$log_file" | grep -E '^ *[0-9]+\) tests/.*\.spec\.ts:' | head -n 30 | sed -E 's~https?://[^[:space:]]+~[URL omitida]~g' | tr '\n' ' ' | cut -c1-5000 || true)
  failures=${failures//'%'/'%25'}
  if [ -n "$failures" ]; then echo "::error title=Casos fallidos::$failures"; fi
  codec_results=$(grep 'WEBKIT_CODEC_DIAGNOSTIC ' "$log_file" | tr '\n' ' ' | cut -c1-1000 || true)
  if [ -n "$codec_results" ]; then echo "::notice title=Diagnóstico de códecs::$codec_results"; fi
  python3 - "$log_file" <<'PYDIAG'
import re, sys
text = open(sys.argv[1], encoding='utf-8', errors='replace').read()
text = re.sub(r'\x1b\[[0-9;]*m', '', text)
blocks = re.split(r'(?m)^\s*\d+\) (?=tests/.*?\.spec\.ts:)', text)[1:]
for block in blocks[:20]:
    lines = block.splitlines()
    body = '\n'.join(lines[:28])[:2000]
    body = re.sub(r'https?://[^\s]+', '[URL omitida]', body)
    body = body.replace('%', '%25').replace('\r', '%0D').replace('\n', '%0A')
    print(f'::error title=Detalle de prueba::{body}')
PYDIAG
else
  diagnostic=$(grep -E 'WEBKIT_(STORAGE|AUDIO|CODEC|DECODER)_DIAGNOSTIC ' "$log_file" | tail -n 1 | cut -c1-1000 || true)
  if [ -n "$diagnostic" ]; then echo "::notice title=Diagnóstico IndexedDB::$diagnostic"; fi
  # Preserve compact Playwright totals as a check annotation, even when the
  # runner's log-storage host is not reachable from the development sandbox.
  summary=$(tail -n 12 "$log_file" | grep -E '[0-9]+ (passed|skipped|failed)' | tr '\n' ' ' | cut -c1-1000 || true)
  if [ -n "$summary" ]; then echo "::notice title=Resumen de pruebas::$summary"; fi
fi
# Estos resultados distinguen soporte real de una degradación explícita; un
# test aprobado con aviso no certifica que el navegador haya podido decodificar.
feature_results=$(grep -E '^(VIDEO_WAVEFORM_RESULT|IMAGE_PROXY_RESULT|VIDEO_PROXY_RESULT|VIDEO_PROXY_AUDIO_RESULT|WEBKIT_CODEC_DIAGNOSTIC|AUDIO_IMPORT_DIAGNOSTIC|SUBTITLE_IMPORT_DIAGNOSTIC) ' "$log_file" | tail -n 10 | sed -E 's~https?://[^[:space:]]+~[URL omitida]~g' | tr '\n' ' ' | cut -c1-2000 || true)
feature_results=${feature_results//'%'/'%25'}
feature_results=${feature_results//$'\r'/'%0D'}
if [ -n "$feature_results" ]; then echo "::notice title=Resultados de capacidades::$feature_results"; fi
exit "$status"
