"""Counts the code of a repository from its Git history."""

import os
import re
import subprocess
from base64 import b64encode
from tempfile import TemporaryDirectory

CODE = re.compile(r"\.(ts|tsx|js|jsx|mjs|py|c|h|cpp|css|scss|html|java|sql)$")
GENERATED = re.compile(r"\.min\.(js|css)$|(^|/)(node_modules|dist|build|vendor)/")
TEST = re.compile(
    r"\.(spec|test|e2e-spec)\.[jt]sx?$|(^|/)test_[^/]*\.py$|(^|/)tests?/.*\.(c|py|[jt]sx?)$"
)


def git(folder, *command, **options):
    return subprocess.run(
        ["git", "-C", folder, "-c", "core.quotePath=false", *command],
        check=True, capture_output=True, text=True, errors="replace", **options,
    ).stdout


def is_mine(author):
    return "matheus" in author.lower()


def lines_added(folder, branch="HEAD"):
    """The lines of code in my commits, even if they were changed later. Merges don't count."""
    history = git(
        folder, "log", branch, "--no-merges", "--find-renames", "--numstat", "--format=@%an"
    )
    total, mine = 0, False
    for line in history.splitlines():
        if line.startswith("@"):
            mine = is_mine(line[1:])
        elif mine and line:
            added, _, file = line.split("\t")
            if added != "-" and CODE.search(file) and not GENERATED.search(file):
                total += int(added)
    return total


def test_files(folder, branch="HEAD"):
    files = git(folder, "ls-tree", "-r", "-z", "--name-only", branch).split("\0")
    return sum(bool(TEST.search(file)) and not GENERATED.search(file) for file in files)


def count(address, token):
    """Downloads the history to a folder that is erased at the end."""
    login = b64encode(f"x-access-token:{token}".encode()).decode()
    # in the environment, because everyone can see the arguments of a command
    settings = os.environ | {
        "GIT_CONFIG_COUNT": "1",
        "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
        "GIT_CONFIG_VALUE_0": f"Authorization: Basic {login}",
        "GIT_TERMINAL_PROMPT": "0",
    }
    with TemporaryDirectory() as folder:
        git(folder, "clone", "--bare", "--single-branch", address, ".", env=settings, timeout=300)
        return {"lines": lines_added(folder), "tests": test_files(folder)}
