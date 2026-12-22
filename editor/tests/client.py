import json
from http.client import HTTPConnection


def ask(url, method="GET", body=None, **headers):
    address, path = url.removeprefix("http://").split("/", 1)
    connection = HTTPConnection(address)
    headers = {name.replace("_", "-"): value for name, value in headers.items()}
    connection.request(method, f"/{path}", None if body is None else json.dumps(body), headers)
    response = connection.getresponse()
    content = response.read()
    connection.close()
    return response.status, json.loads(content) if content else None
