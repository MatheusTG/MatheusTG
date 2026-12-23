import re
import unicodedata

from rules import EditRefused

LOOKALIKES = str.maketrans("013457@$", "oieastas")


def normalize(text):
    """Lowercase words without accents: "RÜD3!" and "r u d e" both become "rude"."""
    letters = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    words = " ".join(re.findall(r"[a-z]+", letters.lower().translate(LOOKALIKES)))
    return re.sub(r"\b([a-z]) (?=[a-z]\b)", r"\1", words)


def has_blocked_word(text, blocked_words):
    return any(f" {word} " in f" {normalize(text)} " for word in blocked_words)


def check(changes, author, message, blocked_words):
    if len(author) > 24 or not author.isprintable():
        raise EditRefused("invalid name")
    if len(message) > 500:
        raise EditRefused("the message is too long")
    public = [author]
    for value in changes.values():
        public += value.values() if isinstance(value, dict) else [value]
    if any(has_blocked_word(text, blocked_words) for text in public if isinstance(text, str)):
        raise EditRefused("this text has a word that is not allowed")
