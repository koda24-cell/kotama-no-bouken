"""Build version information locally; never deploy or expose overlay filenames."""
import datetime
import html
import json
import re
import sys
from pathlib import Path


def render(src, bun, overlay, site, now):
    e = lambda v: html.escape(str(v))
    sha = src["development"]
    if not re.fullmatch(r"[a-f0-9]{40}", sha):
        raise ValueError("Invalid development SHA")
    rows = "".join(
        f"<li>#{x['number']} {e(x['title'])} <code>{e(x.get('head', '不明'))}</code></li>"
        for x in src["included"]
    ) or "<li>なし</li>"
    skip = "".join(
        f"<li>#{x['number']} {e(x['title'])} — {e(x['reason'])}</li>"
        for x in src["skipped"]
    ) or "<li>なし</li>"
    revision = overlay.get("map_revision")
    ready = (
        overlay.get("ok") is True and isinstance(revision, str)
        and re.fullmatch(r"[A-Za-z0-9._-]{1,64}", revision)
        and (site / "preview/f3-ruins-v4-playtest.html").is_file()
    )
    v3 = '<li><a href="/preview/f3-city-v3-playtest.html">第3層 霧に沈む遺跡街 V3（7〜9F・比較用）</a></li>' if (
        site / "preview/f3-city-v3-playtest.html"
    ).is_file() else "<li>V3 比較試遊なし</li>"
    v4 = (
        f'<li><a href="/preview/f3-ruins-v4-playtest.html">第3層 霧に沈む遺跡街 V4（7〜9F）</a> — <code>{e(revision)}</code></li>'
        if ready else "<li>V4 の配信版は確認できません</li>"
    )
    normal = (
        "通常ゲーム：第3層未探索のセーブは初回進入時V4を選択。旧版探索済みセーブは旧版を維持するため、試遊版と通常セーブの地形は必ずしも一致しません。"
        if ready else "通常ゲームのV4適用状態は未確認です。"
    )
    if (site / "release-scope.js").is_file():
        normal = "通常ゲーム：公開予定範囲は第2階層6Fまで。第3層以降は専用試遊でのみ確認可能。通常セーブの範囲外データは保存したまま、対応開発版でご利用ください。"
    qa_entry = (
        '<p>既探索セーブ移行QA：専用新規ブラウザでのみ起動可能（通常セーブ非共有・公開範囲変更なし）。</p>'
        '<p><a href="/f3-normal-qa.html">非公開 第3層移行QA入口</a></p>'
        if ready and overlay.get("normal_f3_qa_entry") is True and (site / "f3-normal-qa.html").is_file()
        else ""
    )
    return f"""<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>確認サイトの中身</title>
<body style="font-family:system-ui;max-width:44rem;margin:2rem auto;padding:0 1rem;overflow-wrap:anywhere"><h1>確認サイトの中身</h1>
<p>更新: {e(now)}<br>development: <code>{sha[:12]}</code>（選択方式: {e(src['mode'])}）<br>完全SHA: <code>{sha}</code><br>統合候補SHA: <code>{e(src.get('result_tree', '不明'))}</code></p>
<h2>含めたPR（head SHA）</h2><ul>{rows}</ul><h2>含められなかったPR</h2><ul>{skip}</ul>
<p>{bun['file_count']} ファイル / {bun['total_bytes']/1e6:.0f} MB</p><p><a href="/">通常ゲームへ</a></p>
<h2>第3層のマップ版（7〜9F）</h2><p>{normal}</p>{qa_entry}
<h3>専用試遊（正式採用前・通常セーブと分離）</h3><ul>{v3}{v4}</ul></body></html>
"""


def main(args):
    src, bun, overlay = (json.loads(Path(p).read_text(encoding="utf-8")) for p in args[:3])
    site = Path(args[3])
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9))).strftime("%Y-%m-%d %H:%M JST")
    (site / "preview-info.html").write_text(render(src, bun, overlay, site, now), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])

