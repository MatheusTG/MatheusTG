from client import ask

from dev import handler


def test_serves_the_page_and_the_addresses(serve, db):
    db.commit()
    url = serve(handler)
    status, page = ask(f"{url}/draft.js")
    assert status == 200
    assert "class Draft" in page
    assert ask(f"{url}/api/readme")[1]["visitors"] is False
    assert ask(f"{url}/api/edit", "POST", {})[0] == 400
    assert ask(f"{url}/api/unknown", "POST", {})[0] == 404
