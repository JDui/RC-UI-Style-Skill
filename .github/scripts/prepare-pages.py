"""Build the Pages artifact with one cache key for the shell and its scenes."""
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit


def prepare(source: Path, output: Path, revision: str) -> None:
    if not re.fullmatch(r"[0-9a-f]{7,64}", revision):
        raise ValueError("Expected a Git revision for the Pages cache key")
    shutil.copytree(source, output)
    resource_tag = re.compile(r"<(?:link|script)\b[^>]*>", re.IGNORECASE)
    attribute = re.compile(r"""(\s(?:href|src)\s*=\s*)(["'])([^"']+)\2""", re.IGNORECASE)

    for page in output.rglob("*.html"):
        def version_attribute(match: re.Match) -> str:
            prefix, quote, value = match.groups()
            url = urlsplit(value)
            if url.scheme or url.netloc or not url.path.endswith((".js", ".css")):
                return match[0]
            if not (page.parent / url.path).is_file():
                raise FileNotFoundError(f"{page.name}: {url.path}")
            query = f"{url.query}&amp;v={revision}" if url.query else f"v={revision}"
            return f"{prefix}{quote}{url._replace(query=query).geturl()}{quote}"

        contents = page.read_text(encoding="utf-8")
        contents = resource_tag.sub(lambda tag: attribute.sub(version_attribute, tag[0]), contents)
        page.write_text(contents, encoding="utf-8")


if __name__ == "__main__":
    source, output, revision = sys.argv[1:]
    prepare(Path(source), Path(output), revision)
