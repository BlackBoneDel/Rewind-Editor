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
fi
exit "$status"
