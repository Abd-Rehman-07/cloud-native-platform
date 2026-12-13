#!/usr/bin/env bash
# Verifies the Kong gateway: API key auth and rate limiting.
# Usage: ./scripts/verify-gateway.sh <api-key>
set -u

KEY="${1:?usage: $0 <api-key>}"
URL="http://localhost:8000/info"

kubectl port-forward -n kong svc/kong-gateway-proxy 8000:80 >/dev/null 2>&1 &
PF_PID=$!
trap 'kill $PF_PID 2>/dev/null' EXIT
sleep 3

echo "## 1. No API key (expect 401)"
curl -s -o /dev/null -w "HTTP %{http_code}\n" "$URL"

echo
echo "## 2. Wrong API key (expect 401)"
curl -s -o /dev/null -w "HTTP %{http_code}\n" -H "apikey: wrong-key" "$URL"

echo
echo "## 3. Valid key, 7 requests in one minute (expect five 200s, then 429)"
for i in 1 2 3 4 5 6 7; do
  resp=$(curl -s -o /dev/null -D - -w "HTTP_CODE:%{http_code}" -H "apikey: $KEY" "$URL")
  code=$(echo "$resp" | grep -o 'HTTP_CODE:[0-9]*' | cut -d: -f2)
  remaining=$(echo "$resp" | grep -i '^x-ratelimit-remaining-minute' | tr -d '\r')
  echo "request $i: HTTP $code  $remaining"
done
