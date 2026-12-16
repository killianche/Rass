"""Check or restore the pinned Rass skills. Never execute downloaded code."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from tempfile import TemporaryDirectory
from urllib.request import urlopen
from zipfile import ZipFile

BASE = Path(__file__).resolve().parents[1]
GLASS_SHA256 = "bf9588d9d1ced5cff1f37f3378e42d8165dcaae7c223c8bea51870b2d23557cf"


def verify_guides(show=False):
    def read(name):
        path = BASE / name
        if path.is_symlink() or not path.is_file():
            raise ValueError(f"Missing project instructions: {name}")
        return path.read_text(encoding="utf-8")

    rules = read("AGENTS.md")
    heading = "## Обязательно для всех агентов Rass"
    mandatory = rules.partition(heading)[2].split("\n## ", 1)[0]
    guides = {}
    for name in ("LIQUID-GLASS.md", "IOS-INTERACTIONS.md", "DESIGN.md"):
        if f"]({name})" not in mandatory:
            raise ValueError(f"AGENTS.md: restore the mandatory link to {name}")
        content = read(name)
        if not content.strip():
            raise ValueError(f"Empty project instructions: {name}")
        if name == "LIQUID-GLASS.md" and hashlib.sha256(content.encode()).hexdigest() != GLASS_SHA256:
            raise ValueError("LIQUID-GLASS.md changed. Review the diff before updating GLASS_SHA256.")
        if name == "DESIGN.md" and "Cal.com" not in content:
            raise ValueError("DESIGN.md: restore the current Cal.com design guidance")
        guides[name] = content
    print(mandatory.strip())
    if show:
        for name, content in guides.items():
            print(f"\n--- {name} ---\n{content}")


def verify(folder, item):
    digest = hashlib.sha256()
    if not (folder / "SKILL.md").is_file() or folder.is_symlink():
        raise ValueError(f"Missing skill: {folder}")
    for f in sorted(folder.rglob("*")):
        if f.is_symlink():
            raise ValueError(f"Unexpected link: {f}")
        if f.is_file():
            digest.update(f.relative_to(folder).as_posix().encode() + b"\0")
            digest.update(hashlib.sha256(f.read_bytes()).digest())
    if digest.hexdigest() != item["sha256"]:
        raise ValueError(f"Unexpected content: {folder}")


def restore(folder, item):
    url = f"https://codeload.github.com/{item['repo']}/zip/{item['commit']}"
    with TemporaryDirectory(dir=folder.parent) as temp:
        archive = Path(temp) / "source.zip"
        dest = Path(temp) / "skill"
        with urlopen(url, timeout=60) as src, archive.open("wb") as out:
            while chunk := src.read(1024 * 1024):
                out.write(chunk)
        with ZipFile(archive) as src:
            for entry in src.infolist():
                path = PurePosixPath(entry.filename)
                if entry.is_dir() or path.is_absolute() or ".." in path.parts or "\\" in entry.filename:
                    continue
                name = PurePosixPath(*path.parts[1:])
                if not name.is_relative_to(item["path"]):
                    continue
                target = dest / name.relative_to(item["path"])
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(src.read(entry))
        verify(dest, item)
        dest.rename(folder)


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--install", action="store_true", help="restore missing directories")
    mode.add_argument("--guides-only", action="store_true", help="check project instructions without installed skills")
    mode.add_argument("--read-design", action="store_true", help="verify and print all mandatory design guides")
    cli.add_argument("--root", type=Path, default=BASE / ".agents/skills")
    args = cli.parse_args()
    verify_guides(show=args.read_design)
    if args.guides_only or args.read_design:
        return
    items = json.loads(Path(__file__).with_name("skills.lock.json").read_text())
    if args.install:
        args.root.mkdir(parents=True, exist_ok=True)
    for item in items:
        folder = args.root / item["name"]
        if args.install and not folder.exists():
            restore(folder, item)
        verify(folder, item)
    print(f"Verified {len(items)} skills")


if __name__ == "__main__":
    try:
        main()
    except ValueError as error:
        raise SystemExit(str(error))
