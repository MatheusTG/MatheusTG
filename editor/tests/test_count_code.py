import os
import subprocess

import pytest

import count_code


@pytest.fixture
def repo(tmp_path):
    def run(*command, author="Matheus Teodoro"):
        names = {f"GIT_{who}_{what}": value for who in ("AUTHOR", "COMMITTER")
                 for what, value in (("NAME", author), ("EMAIL", "a@example.com"))}
        subprocess.run(
            ["git", "-C", tmp_path, "-c", "commit.gpgsign=false", *command], check=True,
            capture_output=True, env=os.environ | names,
        )

    def commit(files, author="Matheus Teodoro"):
        for name, lines in files.items():
            file = tmp_path / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text("".join(f"line {n}\n" for n in range(lines)))
        run("add", "--all")
        run("commit", "-m", "change", author=author)

    run("init", "-b", "main")
    commit({"app.ts": 10, "olá.py": 5, "notes.md": 100, "package-lock.json": 900, "dist/app.js": 50,
            "data.csv": 40, "lib.min.js": 3})
    commit({"other.c": 7}, author="Someone")
    commit({"app.ts": 12, "app.spec.ts": 4, "tests/test_a.py": 3, "node_modules/x/x.test.js": 9})
    run("mv", "app.ts", "main.ts")
    run("commit", "-m", "rename")
    run("checkout", "-b", "side")
    commit({"side.sql": 6})
    run("checkout", "main")
    run("merge", "--no-ff", "-m", "merge", "side")
    return tmp_path


def test_counts_only_my_code(repo):
    # 10 + 5, then 2 + 4 + 3, nothing for the rename, and 6 once
    assert count_code.lines_added(str(repo)) == 30


def test_counts_the_test_files(repo):
    assert count_code.test_files(str(repo)) == 2


def test_downloads_and_counts(repo):
    assert count_code.count(str(repo), "token") == {"lines": 30, "tests": 2}


def test_the_token_is_not_in_the_error(tmp_path):
    with pytest.raises(subprocess.CalledProcessError) as error:
        count_code.count(str(tmp_path / "missing"), "secret token")
    assert "secret" not in f"{error.value} {error.value.stderr}"
