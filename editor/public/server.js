// stays until the tab is closed
export const ownerKey = {
  get: () => sessionStorage.getItem("owner-key"),
  set: (key) => sessionStorage.setItem("owner-key", key),
  forget: () => sessionStorage.removeItem("owner-key"),
};

export async function request(path, body) {
  const key = ownerKey.get();
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: key ? { Authorization: `Bearer ${key}` } : {},
    body: body && JSON.stringify(body),
  });
  if (response.ok) return response;
  const { error } = await response.json().catch(() => ({ error: "something went wrong" }));
  throw new Error(error);
}

export const load = async (path) => (await request(path)).json();
