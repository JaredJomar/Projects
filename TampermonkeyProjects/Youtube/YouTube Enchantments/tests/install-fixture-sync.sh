#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"
units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
name=youtube-enchantments-fixture
lib="${XDG_DATA_HOME:-$HOME/.local/share}/$name"
node_bin=$(node -p 'process.execPath')
common=$(git rev-parse --path-format=absolute --git-common-dir)
project=$(git rev-parse --show-prefix)
mkdir -p "$units" "$lib"

# Keep the runner outside all checkouts. Never execute code from a newly
# discovered branch. Reinstall to update the trusted synchronizer itself.
install -m 644 sync-fixture.mjs watch-fixtures.mjs "$lib/"
printf '%s\n' "$common" "${project%tests/}" "$units/$name.path" > "$lib/config"
cat > "$units/$name.service" <<UNIT
[Unit]
Description=Refresh YouTube Enchantments offline fixtures

[Service]
Type=oneshot
ExecStart="$node_bin" "$lib/watch-fixtures.mjs"

[Install]
WantedBy=default.target
UNIT

# Bootstrap the path unit before enabling it. The service subsequently
# regenerates it only when Git's list of checkouts changes.
"$node_bin" "$lib/watch-fixtures.mjs" --install
systemctl --user daemon-reload
systemctl --user enable "$name.path" "$name.service"
systemctl --user restart "$name.path"
systemctl --user start "$name.service"
