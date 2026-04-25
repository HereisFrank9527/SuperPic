const KEY = "superpic.client.config";

const defaultConfig = {
  token: "",
  defaultAlbum: ""
};

export function loadConfig() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...defaultConfig };
    return { ...defaultConfig, ...JSON.parse(raw) };
  } catch {
    return { ...defaultConfig };
  }
}

export function saveConfig(config) {
  localStorage.setItem(KEY, JSON.stringify({
    token: config.token?.trim() || "",
    defaultAlbum: config.defaultAlbum?.trim() || ""
  }));
}

export function clearConfig() {
  localStorage.removeItem(KEY);
}

