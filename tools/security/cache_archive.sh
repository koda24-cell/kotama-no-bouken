#!/bin/bash
# Caller holds the BuildKit cache lock. Always verify the private working copy.
set -euo pipefail
cache=$1
digest=$2
url=$3
output=$4
[[ $digest =~ ^[0-9a-f]{64}$ && $url == https://* ]]
entry="$cache/$digest"
tmp=$(mktemp)
trap 'rm -f "$tmp"' EXIT
if [[ -e $entry || -L $entry ]]; then
    [[ -f $entry && ! -L $entry ]]
    cp "$entry" "$tmp"
else
    curl -q --proto '=https' --proto-redir '=https' --fail --location \
        --retry 4 --retry-delay 8 --output "$tmp" "$url"
fi
printf '%s  %s\n' "$digest" "$tmp" | sha256sum --check --status
if [[ ! -e $entry ]]; then
    part=$(mktemp "$cache/.download.XXXXXXXX")
    trap 'rm -f "$tmp" "$part"' EXIT
    cp "$tmp" "$part"
    mv "$part" "$entry"
fi
mv "$tmp" "$output"
