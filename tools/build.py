# -*- coding: utf-8 -*-
"""data.js와 index.html의 주제 목록·개수를 content.py에서 생성한다.

    python3 tools/build.py
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))

import content  # noqa: E402

FACET_LABEL = dict(content.FACETS)


def build():
    items, counts = [], {}
    for facet, q, al, at, bl, bt, tip in content.ITEMS:
        counts[facet] = counts.get(facet, 0) + 1
        items.append({
            "id": "%s-%02d" % (facet, counts[facet]),
            "facet": facet,
            "q": q,
            "a": {"label": al, "take": at},
            "b": {"label": bl, "take": bt},
            "tip": tip,
        })

    data = {
        "key": content.SITE_KEY,
        "storageKey": content.STORAGE_KEY,
        "badgeAll": content.BADGE_ALL,
        "filters": [{"key": k, "label": v} for k, v in content.FACETS],
        "items": items,
    }
    (ROOT / "data.js").write_text(
        "window.SNACK=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n",
        encoding="utf-8",
    )

    total = len(items)
    groups = []
    for key, label in content.FACETS:
        if key == "all":
            continue
        rows = [it for it in items if it["facet"] == key]
        if not rows:
            continue
        groups.append('<h3>%s <span>%d</span></h3>\n<ul>' % (label, len(rows)))
        for it in rows:
            groups.append(
                '<li><a href="?q=%s">%s</a></li>' % (it["id"], it["q"].replace("&", "&amp;").replace("<", "&lt;"))
            )
        groups.append("</ul>")
    topic_html = "\n".join(groups)

    html_path = ROOT / "index.html"
    html = html_path.read_text(encoding="utf-8")
    start, end = "<!--TOPICS_START-->", "<!--TOPICS_END-->"
    if start in html and end in html:
        head, rest = html.split(start, 1)
        _, tail = rest.split(end, 1)
        html = head + start + "\n" + topic_html + "\n" + end + tail
    had_token = "{{COUNT}}" in html
    html = html.replace("{{COUNT}}", str(total))
    if not had_token and ("%d개" % total) not in html:
        print("WARNING: index.html에 \"%d개\" 표기가 없습니다. {{COUNT}} 토큰이 이미 치환되어 있어 개수가 어긋날 수 있으니 index.html의 숫자를 직접 확인하세요." % total)
    html_path.write_text(html, encoding="utf-8")

    print("items: %d" % total)
    print("by facet:", ", ".join("%s=%d" % (k, v) for k, v in counts.items()))
    print("wrote data.js, index.html")


if __name__ == "__main__":
    build()
