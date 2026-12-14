"""Run with python3 package_submission.py after updating README.md."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import re
import sys
from urllib.parse import urlparse

root = Path(__file__).resolve().parent
readme = (root / "README.md").read_text(encoding="utf-8")
links = re.findall(r"\]\((https://[^\s)]+)\)", readme)
hosts = [urlparse(link).hostname for link in links]
if not any(host in ("www.youtube.com", "youtube.com", "youtu.be") for host in hosts):
    sys.exit("Add the YouTube demo URL to README.md first.")
if not re.search(r"Deployed App Link:.*\]\(https://[^)\s]+\)", readme) or "REPLACE_" in readme:
    sys.exit("Fill in both README links first.")

files = [
    "README.md", "package.json", "app.js", "server.js", ".env.example", ".gitignore",
    "models/Watch.js", "routes/watchlist.js", "public/index.html", "public/pad.svg",
    "public/style.css", "public/app.js", "public/landscape.js", "public/prices.js",
    "test/fake.js", "test/app.test.js", "test/database.js", "test/live.js"
]
if (root / "package-lock.json").is_file():
    files.append("package-lock.json")
out = root / "PriceQuest-submission.zip"
if out.exists():
    sys.exit("There is already a submission ZIP. Rename it before building another.")
for name in files:
    if not (root / name).is_file():
        sys.exit("Missing " + name)
with ZipFile(out, "x", compression=ZIP_DEFLATED) as z:
    for name in files:
        z.write(root / name, name)
with ZipFile(out) as z:
    if z.testzip() or set(z.namelist()) != set(files):
        sys.exit("ZIP verification failed.")
print("Verified", len(files), "files in", out)
print("Check both README links in a private window before uploading.")
