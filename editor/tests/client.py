import json
from http.client import HTTPConnection


def ask(url, method="GET", body=None, **headers):
    address, path = url.removeprefix("http://").split("/", 1)
    connection = HTTPConnection(address)
    headers = {name.replace("_", "-"): value for name, value in headers.items()}
    connection.request(method, f"/{path}", None if body is None else json.dumps(body), headers)
    response = connection.getresponse()
    content = response.read().decode()
    connection.close()
    if response.getheader("Content-Type", "").startswith("application/json"):
        content = json.loads(content)
    return response.status, content
