#!/usr/bin/env bash
# Builds the public repository tree from this private repository.
#
#   bash scripts/public/export.sh <out-dir>
#
# Copies the tracked files under the paths in scripts/public/allowlist.txt, as committed at HEAD,
# adds the files in scripts/public/template, then refuses to finish if the tree holds anything
# that must stay private. The output has no git history: publish it as a fresh commit.

set -euo pipefail

OUT="${1:?usage: export.sh <out-dir>}"
ROOT="$(git rev-parse --show-toplevel)"
HERE="$ROOT/scripts/public"

if [[ -e "$OUT" && -n "$(ls -A "$OUT" 2>/dev/null)" ]]; then
  echo "error: $OUT is not empty" >&2
  exit 1
fi
mkdir -p "$OUT"

# 1. Allowlisted paths, from the committed tree only (never the working copy or ignored files).
PATHS=()
while IFS= read -r line; do PATHS+=("$line"); done < <(grep -vE '^[[:space:]]*(#|$)' "$HERE/allowlist.txt")
git -C "$ROOT" archive --format=tar HEAD -- "${PATHS[@]}" | tar -x -C "$OUT"

# 2. Public scaffold: README, SECURITY, root manifests.
cp -R "$HERE/template/." "$OUT/"

# 3. Package manifests without the private monorepo wiring (Nx tags, ESLint).
for pkg in contracts-abi math-sdk; do
  python3 - "$ROOT/packages/$pkg/package.json" "$OUT/packages/$pkg/package.json" <<'PY'
import json, sys
src, dst = sys.argv[1], sys.argv[2]
data = json.load(open(src))
data.pop('nx', None)
data['license'] = 'MIT' if data['name'] == '@goton/contracts-abi' else 'BUSL-1.1'
data.get('scripts', {}).pop('lint', None)
json.dump(data, open(dst, 'w'), indent=2)
open(dst, 'a').write('\n')
PY
done

# 4. Denylist: stop if anything private slipped in.
fail=0
deny_paths='(^|/)(\.env[^/]*|apps|docs|scripts/(vps|safe)|AGENTS\.md|docker-compose\.yml|wrangler\.toml|worker\.ts)(/|$)'
if found="$(cd "$OUT" && find . -type f | sed 's#^\./##' | grep -E "$deny_paths")"; then
  echo "error: private paths in the export:" >&2
  echo "$found" >&2
  fail=1
fi
# Private infrastructure and key material. Placeholders such as PRIVATE_KEY=<hex> are fine.
deny_text='31\.97\.189\.81|workers\.dev|BEGIN [A-Z ]*PRIVATE KEY|PRIVATE_KEY=0x[0-9a-fA-F]{64}|pacong12'
if found="$(grep -rlE "$deny_text" "$OUT")"; then
  echo "error: private infrastructure or key material in:" >&2
  echo "$found" >&2
  fail=1
fi
if command -v gitleaks >/dev/null 2>&1; then
  gitleaks detect --no-git --source "$OUT" --config "$HERE/gitleaks.toml" --redact || fail=1
else
  echo "note: gitleaks not installed; CI runs it before publishing" >&2
fi
[[ $fail -eq 0 ]] || exit 1

echo "Exported $(cd "$OUT" && find . -type f | wc -l | tr -d ' ') files to $OUT"
