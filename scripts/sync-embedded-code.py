#!/usr/bin/env python3
"""Copy apps-script/Code.gs into index.html's APPS_SCRIPT_UPGRADE_CODE (the app's 「升級碼」).

Usage: python3 scripts/sync-embedded-code.py          # rewrite index.html
       python3 scripts/sync-embedded-code.py --check  # exit 1 if out of sync
"""
import pathlib, sys

root = pathlib.Path(__file__).resolve().parent.parent
code = (root / "apps-script" / "Code.gs").read_text(encoding="utf-8").rstrip("\n")
if "`" in code or "${" in code:
    sys.exit("Code.gs must not contain backticks or ${ (it is embedded in a JS template literal)")
html_path = root / "index.html"
html = html_path.read_text(encoding="utf-8")
start_marker = "const APPS_SCRIPT_UPGRADE_CODE = String.raw`"
a = html.index(start_marker) + len(start_marker)
b = html.index("`;", a)
new_html = html[:a] + code + html[b:]
if "--check" in sys.argv:
    if new_html != html:
        sys.exit("index.html 升級碼 is out of sync with apps-script/Code.gs; run scripts/sync-embedded-code.py")
    print("in sync")
else:
    html_path.write_text(new_html, encoding="utf-8")
    print("updated" if new_html != html else "already in sync")
