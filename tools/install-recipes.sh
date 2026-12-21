#!/bin/sh
# Copy this fork's custom recipes (recipes/<id>/) into Tauridium's macOS
# custom recipe directory. Recipe folders must be real directories, not
# symlinks, so they are copied. Apply by right-clicking the service and
# choosing Reload, or by restarting Tauridium.
set -eu

ROOT=$(cd "$(dirname "$0")/.." && pwd)
DEST="$HOME/Library/Application Support/dev.brani.tauridium.preview/recipes"

mkdir -p "$DEST"
for dir in "$ROOT"/recipes/*/; do
  id=$(basename "$dir")
  [ -f "$dir/package.json" ] || { echo "skip $id: no package.json"; continue; }
  rsync -a --delete "$dir" "$DEST/$id/"
  echo "installed recipe: $id"
done
echo "Right-click the service and choose Reload (or restart Tauridium) to apply."
