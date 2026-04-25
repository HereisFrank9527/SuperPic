import { getCategories, getTimeline, deleteByIds, deleteByUrls, moveToAlbum, moveUrlsToAlbum, uploadFile } from "./api.js";
import { clearConfig, loadConfig, saveConfig } from "./storage.js";
import { copyText, escapeHtml, formatBytes, getMainAlbum } from "./utils.js";

const $ = (id) => document.getElementById(id);
const els = ["tokenInput","defaultAlbumInput","uploadAlbumInput","statusBadge","albumsList","imagesGrid","pageInfo","listStats","uploadResult","filenameInput","pageSizeSelect","fileInput","fileSelectHint","currentAlbumDisplay","toggleDetailsBtn","selectAllBtn","bulkToolbar","selectedCount","bulkCopyLinksBtn","bulkCopyMarkdownBtn","bulkMoveBtn","bulkDeleteBtn","clearSelectionBtn","announcementModal","closeAnnouncementBtn"]
  .reduce((m, id) => ({ ...m, [id]: $(id) }), {});
const DETAIL_KEY = "superpic.client.showDetails";
const ANNOUNCEMENT_KEY = "superpic.client.announcement.dismissed";
const state = {
  config: loadConfig(),
  albums: [],
  currentAlbum: "",
  page: 1,
  pages: 1,
  total: 0,
  images: [],
  selected: new Set(),
  showDetails: localStorage.getItem(DETAIL_KEY) !== "false",
};

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.remove("hidden");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.add("hidden"), 2400);
}
function setStatus(text, ok = false) {
  els.statusBadge.textContent = text;
  els.statusBadge.className = `status-dot${ok ? " ok" : ""}`;
}
function syncForm() {
  els.tokenInput.value = state.config.token || "";
  els.defaultAlbumInput.value = state.config.defaultAlbum || "";
  els.uploadAlbumInput.value = state.config.defaultAlbum || "";
}
function readConfig() {
  state.config = { token: els.tokenInput.value.trim(), defaultAlbum: els.defaultAlbumInput.value.trim() };
}
function requireToken() {
  readConfig();
  if (!state.config.token) throw new Error("请先输入 token");
}

function showAnnouncement() {
  els.announcementModal.classList.remove("hidden");
  els.announcementModal.setAttribute("aria-hidden", "false");
}

function hideAnnouncement() {
  els.announcementModal.classList.add("hidden");
  els.announcementModal.setAttribute("aria-hidden", "true");
}

function maybeShowAnnouncement() {
  if (!localStorage.getItem(ANNOUNCEMENT_KEY)) showAnnouncement();
}

function dismissAnnouncement() {
  localStorage.setItem(ANNOUNCEMENT_KEY, "true");
  hideAnnouncement();
}

function categoryName(value) {
  if (value == null) return "";
  if (typeof value === "object") return value.name || value.title || value.category || value.album || "";
  return String(value);
}

function uniqueSorted(values) {
  return [...new Set(values.map((x) => categoryName(x).trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN"));
}

function normalizeCategories(payload) {
  if (Array.isArray(payload)) return uniqueSorted(payload);
  if (!payload || typeof payload !== "object") return [];

  const candidates = [
    payload.categories,
    payload.category,
    payload.albums,
    payload.album,
    payload.cats,
    payload.items,
    payload.data,
    payload.result,
    payload.list,
  ];

  for (const item of candidates) {
    if (Array.isArray(item)) return uniqueSorted(item);
    if (item && typeof item === "object") {
      if (Array.isArray(item.categories)) return uniqueSorted(item.categories);
      if (Array.isArray(item.albums)) return uniqueSorted(item.albums);
      if (Array.isArray(item.list)) return uniqueSorted(item.list);
      if (Array.isArray(item.items)) return uniqueSorted(item.items);
      const keys = Object.keys(item).filter((key) => !["err", "msg", "code", "total", "page", "pages", "size"].includes(key));
      if (keys.length) return uniqueSorted(keys);
    }
  }

  return [];
}

function normalizeTimelineDocs(payload) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== "object") return [];
  if (Array.isArray(payload.docs)) return payload.docs;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.list)) return payload.list;
  if (Array.isArray(payload.items)) return payload.items;
  if (payload.data && Array.isArray(payload.data.docs)) return payload.data.docs;
  if (payload.data && Array.isArray(payload.data.list)) return payload.data.list;
  if (payload.data && Array.isArray(payload.data.items)) return payload.data.items;
  if (payload.result && Array.isArray(payload.result.docs)) return payload.result.docs;
  if (payload.result && Array.isArray(payload.result.list)) return payload.result.list;
  if (payload.result && Array.isArray(payload.result.items)) return payload.result.items;
  return [];
}

function collectAlbumsFromImages(images) {
  return uniqueSorted(images.flatMap((img) => Array.isArray(img.categories) ? img.categories : []));
}


function renderAlbums() {
  const allItem = '<div class="album-item'+(!state.currentAlbum?' active':'')+'" data-album=""><span>全部图片</span></div>';
  const albumItems = state.albums.map((name) => `<div class="album-item${state.currentAlbum===name?' active':''}" data-album="${escapeHtml(name)}"><span>${escapeHtml(name)}</span></div>`).join("");
  const emptyHint = state.albums.length ? "" : '<div class="empty-text">未检测到相册，仍可查看全部图片</div>';

  els.albumsList.innerHTML = allItem + albumItems + emptyHint;
  els.currentAlbumDisplay.textContent = state.currentAlbum || state.config.defaultAlbum || "默认相册";
}

function shortId(id = "") {
  return id ? `${id.slice(0, 8)}…${id.slice(-4)}` : "-";
}

function imageKey(img) {
  return img._id || img.url || "";
}

function getSelectedImages() {
  return state.images.filter((img) => state.selected.has(imageKey(img)));
}

function getSelectedIds() {
  return getSelectedImages().map((img) => img._id).filter(Boolean);
}

function updateBulkToolbar() {
  const count = getSelectedImages().length;
  els.bulkToolbar.classList.toggle("hidden", count === 0);
  els.selectedCount.textContent = `已选择 ${count} 张`;

  const selectable = state.images.map(imageKey).filter(Boolean);
  const selectedOnPage = selectable.filter((key) => state.selected.has(key)).length;
  els.selectAllBtn.textContent = selectable.length && selectedOnPage === selectable.length ? "取消全选" : "全选本页";
}

function syncDetailsToggle() {
  els.imagesGrid.classList.toggle("compact", !state.showDetails);
  els.toggleDetailsBtn.textContent = state.showDetails ? "隐藏详情" : "显示详情";
}


function renderImages() {
  els.pageInfo.textContent = `${state.page} / ${state.pages}`;
  els.listStats.textContent = `共 ${state.total} 张`;
  state.selected = new Set([...state.selected].filter((key) => state.images.some((img) => imageKey(img) === key)));

  if (!state.images.length) {
    els.imagesGrid.classList.add("empty");
    els.imagesGrid.innerHTML = '<div class="empty-panel">暂无图片</div>';
    updateBulkToolbar();
    syncDetailsToggle();
    return;
  }

  els.imagesGrid.classList.remove("empty");
  els.imagesGrid.innerHTML = state.images.map((img) => {
    const album = getMainAlbum(img.categories);
    const key = imageKey(img);
    const checked = state.selected.has(key) ? "checked" : "";
    const selectedClass = state.selected.has(key) ? " selected" : "";
    const url = img.url || "";
    const filename = img.filename || "未命名图片";
    const resolution = img.width && img.height ? `${img.width} × ${img.height}` : "未知尺寸";
    const markdown = `![${filename}](${url})`;

    return `<article class="image-card${selectedClass}" data-key="${escapeHtml(key)}">
      <label class="select-box" title="选择图片">
        <input type="checkbox" data-select="${escapeHtml(key)}" ${checked} />
        <span></span>
      </label>
      <a class="image-preview" href="${escapeHtml(url)}" target="_blank" rel="noreferrer">
        <img class="image-thumb" src="${escapeHtml(url)}" alt="${escapeHtml(filename)}" loading="lazy" />
      </a>

      <div class="image-body">
        <div class="image-title-row">
          <h3 class="image-title" title="${escapeHtml(filename)}">${escapeHtml(filename)}</h3>
          <span class="format-pill">${escapeHtml((img.format || "image").toUpperCase())}</span>
        </div>

        <dl class="image-details">
          <div><dt>相册</dt><dd title="${escapeHtml(album)}">${escapeHtml(album)}</dd></div>
          <div><dt>大小</dt><dd>${formatBytes(img.size)}</dd></div>
          <div><dt>尺寸</dt><dd>${resolution}</dd></div>
          <div><dt>上传</dt><dd>${escapeHtml(img.created_at || "未知时间")}</dd></div>
          <div><dt>ID</dt><dd title="${escapeHtml(img._id || "")}">${escapeHtml(shortId(img._id || ""))}</dd></div>
          <div><dt>访问</dt><dd>${Number.isFinite(Number(img.visit)) ? img.visit : 0}</dd></div>
        </dl>
      </div>

      <div class="image-actions">
        <button class="action-btn" data-copy="${escapeHtml(url)}">复制链接</button>
        <button class="action-btn" data-copy="${escapeHtml(markdown)}">复制 MD</button>
        <button class="action-btn" data-move="${escapeHtml(img._id || "")}">移动</button>
        <button class="action-btn danger" data-delete="${escapeHtml(img._id || "")}">删除</button>
      </div>
    </article>`;
  }).join("");
  updateBulkToolbar();
  syncDetailsToggle();
}
function setUploadLog(lines) {
  els.uploadResult.innerHTML = lines.length ? lines.map((x) => `<div>${escapeHtml(x)}</div>`).join("") : "暂无上传记录";
  if (lines.length) { els.uploadResult.classList.remove("empty"); } else { els.uploadResult.classList.add("empty"); }
}

async function loadAlbums() {
  requireToken();
  const data = await getCategories(state.config.token);
  let albums = normalizeCategories(data);

  if (!albums.length) {
    const timeline = await getTimeline(state.config.token, { f: "json", page: 1, size: 100 });
    albums = collectAlbumsFromImages(normalizeTimelineDocs(timeline));
  }

  state.albums = albums;
  if (state.currentAlbum && !state.albums.includes(state.currentAlbum)) state.currentAlbum = "";
  renderAlbums();
  setStatus(`已连接 · ${state.albums.length} 个相册`, true);
}
async function loadImages() {
  requireToken();
  const data = await getTimeline(state.config.token, { categories: state.currentAlbum, filename: els.filenameInput.value.trim(), page: state.page, size: Number(els.pageSizeSelect.value) });
  state.images = normalizeTimelineDocs(data);
  state.page = Number(data.page || data.data?.page || data.result?.page || 1);
  state.pages = Number(data.pages || data.data?.pages || data.result?.pages || 1);
  state.total = Number(data.total || data.data?.total || data.result?.total || state.images.length);
  renderImages();
}

async function testConnection() {
  await loadAlbums();
  await loadImages();
  toast("连接成功");
}
async function startUpload(files) {
  requireToken();
  if (!files.length) throw new Error("请先选择图片文件");
  const album = els.uploadAlbumInput.value.trim() || state.currentAlbum || state.config.defaultAlbum;
  const opts = { categories: album, watermark: $("watermarkInput").checked, compress: $("compressInput").checked, webp: $("webpInput").checked };
  const logs = [];
  for (const file of files) {
    const result = await uploadFile(state.config.token, file, opts);
    logs.unshift(`${file.name} 上传成功：${result.url}`);
    setUploadLog(logs);
  }
  toast(`上传完成，共 ${files.length} 个文件`);
  await loadAlbums();
  await loadImages();
}

function toggleSelectAllOnPage() {
  const keys = state.images.map(imageKey).filter(Boolean);
  const allSelected = keys.length && keys.every((key) => state.selected.has(key));
  keys.forEach((key) => allSelected ? state.selected.delete(key) : state.selected.add(key));
  renderImages();
}

async function copySelectedLinks(markdown = false) {
  const images = getSelectedImages();
  if (!images.length) return toast("请先选择图片");
  const text = images.map((img) => markdown ? `![${img.filename || "image"}](${img.url})` : img.url).join("\n");
  await copyText(text);
  toast(`已复制 ${images.length} 条${markdown ? " Markdown" : "链接"}`);
}

async function bulkMoveSelected() {
  const images = getSelectedImages();
  if (!images.length) return toast("请先选择图片");
  const album = prompt("输入目标相册名", state.currentAlbum || state.config.defaultAlbum || "");
  if (!album) return;

  const ids = images.map((img) => img._id).filter(Boolean);
  const urls = images.filter((img) => !img._id && img.url).map((img) => img.url);
  if (ids.length) await moveToAlbum(state.config.token, ids, album.trim());
  if (urls.length) await moveUrlsToAlbum(state.config.token, urls, album.trim());
  state.selected.clear();
  toast(`已移动 ${images.length} 张图片`);
  await loadAlbums();
  await loadImages();
}

async function bulkDeleteSelected() {
  const images = getSelectedImages();
  if (!images.length) return toast("请先选择图片");
  if (!confirm(`确认删除选中的 ${images.length} 张图片吗？此操作不可恢复。`)) return;

  const ids = images.map((img) => img._id).filter(Boolean);
  const urls = images.filter((img) => !img._id && img.url).map((img) => img.url);
  if (ids.length) await deleteByIds(state.config.token, ids);
  if (urls.length) await deleteByUrls(state.config.token, urls);
  state.selected.clear();
  toast(`已删除 ${images.length} 张图片`);
  await loadAlbums();
  await loadImages();
}


function bootstrap() {
  syncForm();
  bindEvents();
  renderAlbums();
  renderImages();
  maybeShowAnnouncement();
  if (state.config.token) testConnection().catch(() => setStatus("已保存配置，待连接"));
}

bootstrap();


function bindEvents() {
  $("saveConfigBtn").onclick = () => { readConfig(); saveConfig(state.config); toast("配置已保存"); };
  $("clearConfigBtn").onclick = () => { clearConfig(); state.config = loadConfig(); syncForm(); setStatus("未连接"); toast("本地配置已清除"); };
  $("testConnectionBtn").onclick = () => testConnection().catch((e) => toast(`连接失败：${e.message}`));
  $("refreshAlbumsBtn").onclick = () => loadAlbums().catch((e) => toast(e.message));
  $("reloadBtn").onclick = () => loadImages().catch((e) => toast(e.message));
  $("applyFilterBtn").onclick = () => { state.page = 1; loadImages().catch((e) => toast(e.message)); };
  $("prevPageBtn").onclick = () => { if (state.page > 1) { state.page -= 1; loadImages().catch((e) => toast(e.message)); } };
  $("nextPageBtn").onclick = () => { if (state.page < state.pages) { state.page += 1; loadImages().catch((e) => toast(e.message)); } };
  $("uploadBtn").onclick = () => startUpload([...els.fileInput.files]).catch((e) => toast(`上传失败：${e.message}`));
  els.fileInput.onchange = () => {
    const count = els.fileInput.files.length;
    els.fileSelectHint.textContent = count ? `已选择 ${count} 个文件` : "或直接 Ctrl+V 粘贴截图";
  };
  els.toggleDetailsBtn.onclick = () => {
    state.showDetails = !state.showDetails;
    localStorage.setItem(DETAIL_KEY, String(state.showDetails));
    syncDetailsToggle();
  };
  els.selectAllBtn.onclick = () => toggleSelectAllOnPage();
  els.clearSelectionBtn.onclick = () => { state.selected.clear(); renderImages(); };
  els.bulkCopyLinksBtn.onclick = () => copySelectedLinks(false).catch((e) => toast(e.message));
  els.bulkCopyMarkdownBtn.onclick = () => copySelectedLinks(true).catch((e) => toast(e.message));
  els.bulkMoveBtn.onclick = () => bulkMoveSelected().catch((e) => toast(e.message));
  els.bulkDeleteBtn.onclick = () => bulkDeleteSelected().catch((e) => toast(e.message));
  els.closeAnnouncementBtn.onclick = () => dismissAnnouncement();
  els.announcementModal.onclick = (e) => {
    if (e.target === els.announcementModal || e.target.classList.contains("modal-backdrop")) dismissAnnouncement();
  };

  els.albumsList.onclick = (e) => { const target = e.target.closest("[data-album]"); if (!target) return; state.currentAlbum = target.dataset.album || ""; els.uploadAlbumInput.value = state.currentAlbum; renderAlbums(); state.page = 1; loadImages().catch((er) => toast(er.message)); };
  els.imagesGrid.onclick = async (e) => {
    const select = e.target.closest("[data-select]");
    if (select) {
      const key = select.dataset.select;
      select.checked ? state.selected.add(key) : state.selected.delete(key);
      select.closest(".image-card")?.classList.toggle("selected", select.checked);
      updateBulkToolbar();
      return;
    }

    const button = e.target.closest("button"); if (!button) return;
    const card = button.closest(".image-card");
    const image = state.images.find((img) => imageKey(img) === card?.dataset.key);
    if (!image) return;
    try {
      if (button.dataset.copy) { await copyText(button.dataset.copy); toast("已复制到剪贴板"); }
      if (button.dataset.delete && confirm("确认删除这张图片吗？")) {
        if (image._id) await deleteByIds(state.config.token, [image._id]);
        else if (image.url) await deleteByUrls(state.config.token, [image.url]);
        toast("删除成功");
        await loadImages();
      }
      if (button.dataset.move) {
        const album = prompt("输入新的相册名", state.currentAlbum || state.config.defaultAlbum || "");
        if (!album) return;
        if (image._id) await moveToAlbum(state.config.token, [image._id], album);
        else if (image.url) await moveUrlsToAlbum(state.config.token, [image.url], album);
        toast("已移动到新相册");
        await loadAlbums();
        await loadImages();
      }
    } catch (err) { toast(err.message); }
  };
  document.addEventListener("paste", (e) => { const files = [...e.clipboardData.items].filter((i) => i.kind === "file").map((i) => i.getAsFile()).filter(Boolean); if (files.length) startUpload(files).catch((er) => toast(`粘贴上传失败：${er.message}`)); });
}
