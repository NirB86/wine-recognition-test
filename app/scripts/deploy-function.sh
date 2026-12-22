#!/usr/bin/env bash
# Bundles supabase/functions/claude (with the shared server code and the Claude SDK) into one
# file and deploys it to the Supabase project, through the Management API.
#   SUPABASE_ACCESS_TOKEN=sbp_... PROJECT_REF=bnhsjiocallijorbllkb scripts/deploy-function.sh
# (Or paste dist-function/index.js into Dashboard → Edge Functions → Deploy a new function → Via editor,
#  named "claude", with "Verify JWT" off: the function checks the sign-in itself.)
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PROJECT_REF:?set PROJECT_REF}"
mkdir -p dist-function
npx esbuild supabase/functions/claude/index.ts --bundle --format=esm --platform=neutral \
  --main-fields=module,main --target=es2022 --outfile=dist-function/index.js --log-level=warning
curl -sS --fail-with-body -X POST "https://api.supabase.com/v1/projects/$PROJECT_REF/functions/deploy?slug=claude" \
  -H "Authorization: Bearer ${SUPABASE_ACCESS_TOKEN:-proxy-injected}" \
  -F 'metadata={"name":"claude","entrypoint_path":"index.js","verify_jwt":false};type=application/json' \
  -F "file=@dist-function/index.js;filename=index.js;type=application/javascript"
echo
