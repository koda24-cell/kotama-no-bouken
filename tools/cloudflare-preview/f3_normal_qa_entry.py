"""Protected overlay only: an explicit clean-profile entry for ordinary F3 migration.
No private asset bytes, source changes to the normal game, or deployment side effects.
"""
import json
import re
from pathlib import Path

PAGE = "f3-normal-qa.html"
MARKER = "kotamaF3CleanProfileQA"
MIGRATION = "tools/cloudflare-preview/f3_save_migration.js"


def render(index, scope):
    # Unique anchors; fail rather than accidentally serving the unrestricted
    # game from the normal entry. This copy only is limited to QA area 3.
    scope_anchor = 'const limited = !isolated;'
    max_anchor = 'const maxArea = limited ? 2 : 5;'
    if scope.count(scope_anchor) != 1 or scope.count(max_anchor) != 1:
        raise ValueError("QA scope anchors changed")
    scope = scope.replace(scope_anchor, 'const limited = false;').replace(max_anchor, 'const maxArea = 3;')
    if re.search(r'</script', scope, re.I):
        raise ValueError("Unexpected inline script terminator")
    matches = re.findall(r'<script src="\./release-scope\.js\?v=[^"]+" defer></script>', index)
    if len(matches) != 1 or index.count('<title>コタマのぼうけん</title>') != 1:
        raise ValueError("QA index anchors changed")
    page = index.replace(matches[0], '<script>' + scope + '</script>', 1)
    page = page.replace('<title>コタマのぼうけん</title>', '<title>コタマのぼうけん｜非公開 第3層移行QA</title>', 1)
    # Prevent ordinary smartphone redirect from leaving the isolated QA path.
    mobile = 'if (window.self === window.top && ('
    if page.count(mobile) != 1:
        raise ValueError("QA mobile redirect anchor changed")
    page = page.replace(mobile, 'if (false && (', 1)
    # The game markup is inert until the runner's fresh-profile marker is
    # present. Storage is native, so migration and reload exercise real APIs.
    # The marker cannot be set by a query parameter or ordinary navigation.
    payload = json.dumps(page, ensure_ascii=True).replace('<', '\\u003c')
    return """<!doctype html><html lang="ja"><meta charset="utf-8">
<title>非公開 第3層移行QA</title>
<body><h1>非公開 第3層移行QA</h1><p id="qa-status">検査専用の新規ブラウザからのみ起動できます。通常セーブは使用しないでください。</p>
<script>
(() => {
  'use strict';
  try {
    if (window.self !== window.top) return;
    const mode = sessionStorage.getItem('""" + MARKER + """');
    if (mode !== 'start' && mode !== 'active') return;
    if (mode === 'start') {
      if (localStorage.length !== 0) {
        document.getElementById('qa-status').textContent = '既存保存領域を検出しました。検査を停止します。';
        return;
      }
      sessionStorage.setItem('""" + MARKER + """','active');
    }
    document.open();
    document.write(""" + payload + """);
    document.close();
  } catch (_) {
    // No game scripts are loaded if the storage guard fails.
    const p = document.getElementById('qa-status');
    if (p) p.textContent = '検査の前提条件が満たされません。';
  }
})();
</script></body></html>"""


def install(tree, state):
    root = Path(tree)
    # Only a candidate with the real migration code may generate this route.
    migration = root / MIGRATION
    boot = root / "field/f3-v4-normal-bootstrap.js"
    if not migration.is_file():
        return
    if not migration.read_text(encoding="utf-8").strip() or migration.read_text(encoding="utf-8").strip() not in boot.read_text(encoding="utf-8"):
        raise ValueError("F3 migration not installed in protected bootstrap")
    output = root / PAGE
    source = render((root / "index.html").read_text(encoding="utf-8"),
                    (root / "release-scope.js").read_text(encoding="utf-8"))
    # No overwrite; preview deployment proceeds only with verified overlay.
    with output.open("x", encoding="utf-8") as f:
        f.write(source)
    state["copied"].append(PAGE)
    state["normal_f3_qa_entry"] = True
