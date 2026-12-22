import pytest

from texts import has_blocked_word


@pytest.mark.parametrize(
    "text", ["rude", "RUDE!", "so rude, sir", "rüde", "r.u.d.e", "ru.de rude", "rud3", "ｒｕｄｅ"]
)
def test_finds_a_disguised_word(text):
    assert has_blocked_word(text, ["rude"])


@pytest.mark.parametrize("text", ["", "crude", "rudeness", "ru de"])
def test_ignores_words_that_only_look_alike(text):
    assert not has_blocked_word(text, ["rude"])


def test_finds_a_whole_phrase():
    assert has_blocked_word("What a very bad day", ["very bad"])
    assert not has_blocked_word("very, not bad", ["very bad"])
