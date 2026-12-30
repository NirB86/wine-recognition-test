#!/usr/bin/env bash
# Writes supabase/functions/claude/paste/index.js: the "claude" function in one small file to paste into
# Supabase (Dashboard → Edge Functions → Deploy a new function → Via editor, named "claude", Verify JWT off).
# Supabase loads the Claude library itself (the npm: import), so the file stays small.
set -euo pipefail
cd "$(dirname "$0")/.."
V=$(node -p "require('@anthropic-ai/sdk/package.json').version")
npx esbuild supabase/functions/claude/index.ts --bundle --format=esm --platform=neutral --target=es2022 \
  --external:@anthropic-ai/sdk --outfile=supabase/functions/claude/paste/index.js --log-level=warning
sed -i "s#from \"@anthropic-ai/sdk\"#from \"npm:@anthropic-ai/sdk@$V\"#" supabase/functions/claude/paste/index.js
echo "written: supabase/functions/claude/paste/index.js"
