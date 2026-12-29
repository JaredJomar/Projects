"""Prompt locally and run the adjacent Archive.org downloader in-process."""

import re
import runpy
import sys
import warnings
from getpass import GetPassWarning, getpass
from pathlib import Path

DOWNLOADER = Path(__file__).resolve().with_name("archive-org-downloader.py")
RESOLUTION = 3


def book_url(value):
    # Keep the item identifier and drop the viewer page, query and fragment.
    match = re.fullmatch(
        r"https://(?:www\.)?archive\.org/details/([A-Za-z0-9_-][A-Za-z0-9_.-]*)(?:[/?#].*)?",
        value.strip(),
        re.ASCII | re.IGNORECASE,
    )
    if not match:
        raise ValueError("Expected an HTTPS link to archive.org/details/<identifier>.")
    return "https://archive.org/details/" + match[1]


def main():
    if not DOWNLOADER.is_file():
        raise SystemExit(f"Missing downloader: {DOWNLOADER}")
    try:
        url = book_url(input("Book URL: "))
        email = input("Archive.org email: ").strip()
        with warnings.catch_warnings():
            warnings.simplefilter("error", GetPassWarning)
            password = getpass("Archive.org password: ")
    except GetPassWarning:
        raise SystemExit("Run in a terminal that can hide password input.") from None
    except (EOFError, KeyboardInterrupt):
        raise SystemExit("Cancelled.") from None
    except ValueError as error:
        raise SystemExit(str(error)) from None
    if not email or not password:
        raise SystemExit("Email and password are required.")

    # The upstream CLI requires argparse options. Keep credentials out of the
    # OS command line and use option=value so leading dashes stay literal.
    previous = sys.argv
    try:
        sys.argv = [str(DOWNLOADER), f"--email={email}", f"--password={password}",
                    f"--resolution={RESOLUTION}", f"--url={url}"]
        runpy.run_path(str(DOWNLOADER), run_name="__main__")
    finally:
        sys.argv = previous


if __name__ == "__main__":
    main()
