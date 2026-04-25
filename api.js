const API = "https://api.superbed.cn";

async function request(path, { method = "GET", token, query, form, json } = {}) {
  const url = new URL(`${API}${path}`);
  if (query) Object.entries(query).forEach(([k, v]) => v !== "" && v != null && url.searchParams.set(k, String(v)));
  const options = { method, headers: {} };
  if (token && method === "GET") url.searchParams.set("token", token);
  if (form) {
    options.body = form;
  } else if (json) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(token ? { token, ...json } : json);
  }
  const resp = await fetch(url, options);
  const text = await resp.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  if (data?.err) throw new Error(data.msg || "接口返回错误");
  return data;
}

export async function getCategories(token) {
  return request("/categories", { token });
}

export async function getTimeline(token, params) {
  return request("/timeline", { token, query: { f: "json", ...params } });
}

export async function deleteByIds(token, ids) {
  return request("/delete", { method: "POST", json: { ids }, token });
}


export async function deleteByUrls(token, urls) {
  return request("/delete", { method: "POST", json: { urls }, token });
}

export async function moveToAlbum(token, ids, categories) {
  return request("/categories", { method: "POST", json: { ids, categories: [categories] }, token });
}

export async function moveUrlsToAlbum(token, urls, categories) {
  return request("/categories", { method: "POST", json: { urls, categories: [categories] }, token });
}


export async function uploadFile(token, file, options = {}) {
  const form = new FormData();
  form.set("token", token);
  form.set("file", file, options.filename || file.name);
  if (options.categories) form.set("categories", options.categories);
  ["watermark", "compress", "webp"].forEach((key) => {
    if (options[key] != null) form.set(key, String(Boolean(options[key])));
  });
  return request("/upload", { method: "POST", form });
}

export async function uploadByUrl(token, src, options = {}) {
  const form = new FormData();
  form.set("token", token);
  form.set("src", src);
  if (options.categories) form.set("categories", options.categories);
  if (options.filename) form.set("filename", options.filename);
  return request("/upload", { method: "POST", form });
}

