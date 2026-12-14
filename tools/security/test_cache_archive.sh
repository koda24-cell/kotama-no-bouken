#!/bin/bash
set -euo pipefail
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
mkdir "$dir/cache"
cat > "$dir/curl" <<'MOCK'
#!/bin/bash
echo called >> "$calls"
while [[ $1 != --output ]]; do shift; done
printf fixture > "$2"
exit "$status"
MOCK
chmod +x "$dir/curl"
export PATH="$dir:$PATH" status=0 calls="$dir/calls"
digest=$(printf fixture | sha256sum | cut -d' ' -f1)
fetch() {
    bash "$(dirname "$0")/cache_archive.sh" "$dir/cache" "$1" https://example.invalid/file "$dir/out"
}
fetch "$digest"
cmp "$dir/out" "$dir/cache/$digest"
rm "$dir/out"
status=22
fetch "$digest"
[[ $(wc -l < "$calls") == 1 ]]
rm "$dir/out"
printf corrupt > "$dir/cache/$digest"
if fetch "$digest"; then exit 1; fi
[[ ! -e $dir/out ]]
other=$(printf bad | sha256sum | cut -d' ' -f1)
if fetch "$other"; then exit 1; fi
status=0
if fetch "$other"; then exit 1; fi
[[ ! -e $dir/out && ! -e $dir/cache/$other && $(wc -l < "$calls") == 3 ]]
echo "cache tests passed"
