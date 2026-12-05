"""Compare published HTML with the last snapshot accepted by IndexNow."""
import hashlib
import json
import os
import sys
from pathlib import Path
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree

HOST = "ar-gas.github.io"
STATE = Path(".indexnow/state.json")


def snapshot():
    public = Path("public")
    pages = {}
    for loc in ElementTree.parse(public / "sitemap.xml").iterfind(".//{*}loc"):
        url = loc.text
        address = urlsplit(url)
        if address.scheme != "https" or address.netloc != HOST:
            raise ValueError(f"Unexpected sitemap URL: {url}")
        page = public / unquote(address.path).strip("/") / "index.html"
        pages[url] = hashlib.sha256(page.read_bytes()).hexdigest()
    if not pages:
        raise ValueError("Empty sitemap")
    return pages


def submit(current):
    previous = json.loads(STATE.read_text()) if STATE.exists() else {}
    changed = sorted(url for url in current.keys() | previous.keys()
                     if previous.get(url) != current.get(url))
    if changed:
        key = os.environ["INDEXNOW_KEY"]
        payload = {"host": HOST, "key": key, "urlList": changed}
        request = Request("https://api.indexnow.org/indexnow",
                          data=json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json"})
        with urlopen(request, timeout=30) as response:
            if response.status not in (200, 202):
                raise RuntimeError(f"Unexpected IndexNow status: {response.status}")
            print(f"IndexNow HTTP {response.status} for {len(changed)} URLs")
    else:
        print("No changed URLs")
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(current, sort_keys=True))


if __name__ == "__main__":
    if sys.argv[1] == "snapshot":
        print(json.dumps(snapshot(), separators=(",", ":")))
    else:
        submit(json.loads(os.environ["PAGE_HASHES"]))
