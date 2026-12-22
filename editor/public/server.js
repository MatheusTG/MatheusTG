export async function request(path, body) {
  const response = await fetch(path, {
    method: body ? "POST" : "GET",
    body: body && JSON.stringify(body),
  });
  if (response.ok) return response;
  const { error } = await response.json().catch(() => ({ error: "something went wrong" }));
  throw new Error(error);
}

export const load = async (path) => (await request(path)).json();
