const TOKEN_KEY = "gh_portfolio_token";
const API_BASE = "https:__api.github.com_repos_Andrey-Murdasov_engineering_contents_".replace(/_/g, "/");
const REPO_URL = "https:__api.github.com_repos_Andrey-Murdasov_engineering".replace(/_/g, "/");


const gateBox = document.getElementById("gate-box");
const closedView = document.getElementById("gate-closed-view");
const openView = document.getElementById("gate-open-view");
const tokenInput = document.getElementById("gh-token");

function showStatus(text, type) {
  const el = document.getElementById("status");
  el.textContent = text;
  el.className = "status-msg " + type;
}

function setGateState(isOpen) {
  gateBox.className = isOpen ? "gate-box gate-open" : "gate-box gate-closed";
  closedView.style.display = isOpen ? "none" : "block";
  openView.style.display = isOpen ? "flex" : "none";
}

function getToken() {
  return (localStorage.getItem(TOKEN_KEY) || tokenInput.value || "").trim();
}

async function verifyAndOpenGate(tokenToCheck, isManual) {
  if (!tokenToCheck) {
    setGateState(false);
    return;
  }
  if (isManual) showStatus("⏳ Проверяю токен...", "status-load");
  try {
    const res = await fetch(REPO_URL, {
      headers: { "Authorization": "Bearer " + tokenToCheck, "Accept": "application/vnd.github+json" }
    });
    if (!res.ok) throw new Error("Токен не подошёл (код " + res.status + ")");
    localStorage.setItem(TOKEN_KEY, tokenToCheck);
    setGateState(true);
    if (isManual) showStatus("🟢 Калитка открыта! Вы в системе.", "status-ok");
  } catch (err) {
    localStorage.removeItem(TOKEN_KEY);
    setGateState(false);
    if (isManual) showStatus("❌ " + err.message, "status-err");
  }
}

document.getElementById("login-btn").addEventListener("click", function() {
  verifyAndOpenGate(tokenInput.value.trim(), true);
});

document.getElementById("logout-btn").addEventListener("click", function() {
  localStorage.removeItem(TOKEN_KEY);
  tokenInput.value = "";
  setGateState(false);
  showStatus("🔒 Вы вышли из системы.", "status-load");
});

function compressImage(file, wmMode) {
  return new Promise(function(resolve) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement("canvas");
        let w = img.width;
        let h = img.height;
        if (w > 1200) {
          h = Math.round((h * 1200) / w);
          w = 1200;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);

        // Вызов внешнего модуля водяных знаков
        if (typeof applyWatermark === "function") {
          applyWatermark(ctx, w, h, wmMode);
        }

        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        resolve(dataUrl.split(",")[1]);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}



async function ghApi(path, method, body) {
  const token = getToken();
  if (!token) throw new Error("Сначала откройте калитку (введите токен)!");
  const opts = {
    method: method || "GET",
    headers: {
      "Authorization": "Bearer " + token,
      "Accept": "application/vnd.github+json",
      "Content-Type": "application/json"
    }
  };
  if (body) opts.body = JSON.stringify(body);
  const url = (!method || method === "GET")
    ? API_BASE + path + "?t=" + Date.now()
    : API_BASE + path;
  const res = await fetch(url, opts);
  if (res.status === 401) {
    localStorage.removeItem(TOKEN_KEY);
    setGateState(false);
    throw new Error("Токен недействителен (401). Введите его заново.");
  }
  if (!res.ok) throw new Error("Ошибка GitHub (" + res.status + ")");
  return res.json();
}

// === ГЕНЕРАТОР СТАТИЧЕСКОГО HTML ДЛЯ SEO ===
function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildCategoryHtml(projects, category) {
  const filtered = projects.filter(p => p.category === category && !p.hidden);
  if (!filtered.length) {
    return '<div id="projects-container" class="projects-grid">\n  <p style="color:#666;">Примеры работ в этом разделе скоро появятся.</p>\n</div>';
  }

  const cardsHtml = filtered.map(item => {
    const imgs = Array.isArray(item.images) ? item.images : (item.image ? [item.image] : []);
    const mainImg = imgs[0] || "";
    const safeTitle = escapeHtml(item.title);
    const safeDesc = escapeHtml(item.description);
    const safeLoc = escapeHtml(item.location);

    let thumbsHtml = "";
    if (imgs.length > 1) {
      thumbsHtml = `<div style="display:flex; gap:6px; padding:8px 16px 0 16px; flex-wrap:wrap;">` +
        imgs.map((src, idx) => `<img src="${src}" data-idx="${idx}" style="width:44px; height:34px; object-fit:cover; border:2px solid #333; cursor:pointer;" alt="${safeTitle} — фото ${idx + 1}" loading="lazy">`).join("") +
        `</div>`;
    }

    const videoBtnHtml = item.video
      ? `<a href="${escapeHtml(item.video)}" target="_blank" rel="noopener" class="retro-btn" style="background:#f7e83e;color:#111;margin-bottom:12px;text-align:center;width:100%;">▶️ Смотреть видеообзор</a>`
      : "";

    return `
      <div class="project-card">
        <div class="project-thumb-wrap">
          <img class="main-card-img" src="${mainImg}" alt="${safeTitle}" loading="lazy">
        </div>
        ${thumbsHtml}
        <div class="project-body">
          <div>
            <div class="project-title">${safeTitle}</div>
            <div class="project-desc">${safeDesc}</div>
          </div>
          <div>
            ${videoBtnHtml}
            <div class="project-meta">
              ${safeLoc ? `📍 ${safeLoc}` : ""}
            </div>
          </div>
        </div>
      </div>`;
  }).join("\n");

  return `<div id="projects-container" class="projects-grid">${cardsHtml}\n</div>`;
}

async function syncStaticPages(projects, categories) {
  const uniqueCats = [...new Set(categories)].filter(Boolean);
  for (const cat of uniqueCats) {
    const fileName = cat + ".html";
    showStatus("⏳ Обновляю HTML-страницу " + fileName + " для поисковиков...", "status-load");
    const fileData = await ghApi(fileName, "GET");
    const binStr = atob(fileData.content.replace(/\s/g, ""));
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const htmlContent = new TextDecoder("utf-8").decode(bytes);

    const startTag = "<!-- PROJECTS_START -->";
    const endTag = "<!-- PROJECTS_END -->";
    const startIdx = htmlContent.indexOf(startTag);
    const endIdx = htmlContent.indexOf(endTag);

    if (startIdx === -1 || endIdx === -1) {
      throw new Error("В файле " + fileName + " не найдены метки PROJECTS_START / PROJECTS_END!");
    }

    const generatedBlock = startTag + "\n" + buildCategoryHtml(projects, cat) + "\n      " + endTag;
    const updatedHtml = htmlContent.slice(0, startIdx) + generatedBlock + htmlContent.slice(endIdx + endTag.length);

    const encodedBytes = new TextEncoder().encode(updatedHtml);
    let binary = "";
    for (let i = 0; i < encodedBytes.length; i++) binary += String.fromCharCode(encodedBytes[i]);
    const updatedBase64 = btoa(binary);

    await ghApi(fileName, "PUT", {
      message: "Sync static portfolio in " + fileName,
      content: updatedBase64,
      sha: fileData.sha
    });
  }
}

window.syncAllPagesManual = async function() {
  try {
    showStatus("⏳ Загружаю базу проектов и обновляю все 4 страницы...", "status-load");
    const existing = await ghApi("projects.json", "GET");
    const binStr = atob(existing.content.replace(/\s/g, ""));
    const bytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
    const projects = JSON.parse(new TextDecoder("utf-8").decode(bytes));

    await syncStaticPages(projects, ["obmer", "electrika", "avtonomka", "remont"]);
    showStatus("✅ Все 4 страницы успешно обновлены из projects.json!", "status-ok");
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  }
};

let selectedFiles = []; // Элементы вида { file: File|null, preview: string, existingPath: string|null }
let editingIndex = null; // null = новый проект, число = индекс редактируемого проекта

const photoInput = document.getElementById("p-photos");
const queueEl = document.getElementById("photo-queue");
const submitBtn = document.getElementById("submit-btn");
const cancelEditBtn = document.getElementById("cancel-edit-btn");

function renderPhotoQueue() {
  if (!selectedFiles.length) {
    queueEl.innerHTML = "";
    return;
  }
  queueEl.innerHTML = selectedFiles.map(function(item, idx) {
    return `
      <div style="border: 2px solid #111; background: #f5f5f5; padding: 5px; text-align: center;">
        <div style="font-size: 11px; font-weight: 800; margin-bottom: 4px;">№${idx + 1} ${idx === 0 ? "(Главное)" : ""}</div>
        <img src="${item.preview}" style="width: 100%; height: 75px; object-fit: cover; border: 1px solid #333; margin-bottom: 5px;">
        <div style="display: flex; justify-content: space-between; gap: 2px;">
          <button type="button" onclick="moveQueuePhoto(${idx}, -1)" style="flex:1; border:1px solid #111; background:#fff; font-weight:800; cursor:pointer;" ${idx === 0 ? "disabled" : ""}>⬅️</button>
          <button type="button" onclick="removeQueuePhoto(${idx})" style="flex:1; border:1px solid #111; background:#ff8a80; font-weight:800; cursor:pointer;">✕</button>
          <button type="button" onclick="moveQueuePhoto(${idx}, 1)" style="flex:1; border:1px solid #111; background:#fff; font-weight:800; cursor:pointer;" ${idx === selectedFiles.length - 1 ? "disabled" : ""}>➡️</button>
        </div>
      </div>
    `;
  }).join("");
}

window.moveQueuePhoto = function(idx, dir) {
  const target = idx + dir;
  if (target < 0 || target >= selectedFiles.length) return;
  const temp = selectedFiles[idx];
  selectedFiles[idx] = selectedFiles[target];
  selectedFiles[target] = temp;
  renderPhotoQueue();
};

window.removeQueuePhoto = function(idx) {
  selectedFiles.splice(idx, 1);
  renderPhotoQueue();
};

photoInput.addEventListener("change", function() {
  const files = Array.from(photoInput.files);
  files.forEach(function(file) {
    selectedFiles.push({
      file: file,
      preview: URL.createObjectURL(file),
      existingPath: null
    });
  });
  photoInput.value = "";
  renderPhotoQueue();
});

// Активация режима редактирования существующего проекта
window.startEditProject = async function(idx) {
  try {
    const res = await fetch("projects.json?v=" + Date.now());
    const projects = await res.json();
    const p = projects[idx];
    if (!p) return;

    editingIndex = idx;
    document.getElementById("p-category").value = p.category || "obmer";
    document.getElementById("p-title").value = p.title || "";
    document.getElementById("p-location").value = p.location || "";
    document.getElementById("p-desc").value = p.description || "";
    document.getElementById("p-video").value = p.video || "";

    const rawImgs = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    selectedFiles = rawImgs.map(function(path) {
      return { file: null, preview: path, existingPath: path };
    });
    renderPhotoQueue();

    submitBtn.textContent = "💾 Сохранить изменения";
    submitBtn.style.background = "#2e7d32"; // Зелёная кнопка
    cancelEditBtn.style.display = "block";

    window.scrollTo({ top: 0, behavior: "smooth" });
    showStatus("✏️ Режим редактирования: «" + p.title + "». Поменяйте порядок фото или текст и нажмите «Сохранить изменения».", "status-load");
  } catch (err) {
    showStatus("❌ Не удалось загрузить данные проекта для редактирования.", "status-err");
  }
};

window.cancelEdit = function() {
  editingIndex = null;
  document.getElementById("project-form").reset();
  selectedFiles = [];
  renderPhotoQueue();
  submitBtn.textContent = "🚀 Опубликовать проект на сайте";
  submitBtn.style.background = "#db5323";
  cancelEditBtn.style.display = "none";
  document.getElementById("status").style.display = "none";
};

document.getElementById("project-form").addEventListener("submit", async function(e) {
  e.preventDefault();
  if (!selectedFiles.length) return showStatus("Должно быть хотя бы одно фото!", "status-err");

  submitBtn.disabled = true;

  try {
    const finalPaths = [];
    const timestamp = Date.now();

    for (let i = 0; i < selectedFiles.length; i++) {
      const item = selectedFiles[i];
      if (item.existingPath) {
        // Уже загруженное ранее фото просто сохраняем в новом порядке
        finalPaths.push(item.existingPath);
      } else {
        // Новое фото сжимаем и загружаем
        showStatus("⏳ Загружаю новое фото " + (i + 1) + " из " + selectedFiles.length + "...", "status-load");
        const wmMode = document.getElementById("p-watermark").value;
        const base64Content = await compressImage(item.file, wmMode);
        const fileName = "img/projects/" + timestamp + "_" + String(i + 1).padStart(2, "0") + ".jpg";

        await ghApi(fileName, "PUT", {
          message: "Add photo " + timestamp + "_" + (i + 1),
          content: base64Content
        });
        finalPaths.push(fileName);
      }
    }

    showStatus("⏳ Сохраняю базу проектов...", "status-load");
    let projects = [];
    let sha = null;
    try {
      const existing = await ghApi("projects.json", "GET");
      sha = existing.sha;
      projects = JSON.parse(decodeURIComponent(escape(atob(existing.content))));
    } catch (err) {
      projects = [];
    }

    const oldCategory = editingIndex !== null ? projects[editingIndex].category : null;
    const newCategory = document.getElementById("p-category").value;

    const projectData = {
      category: newCategory,
      title: document.getElementById("p-title").value.trim(),
      location: document.getElementById("p-location").value.trim(),
      description: document.getElementById("p-desc").value.trim(),
      video: document.getElementById("p-video").value.trim(),
      images: finalPaths,
      hidden: editingIndex !== null ? Boolean(projects[editingIndex].hidden) : false,
      date: editingIndex !== null ? (projects[editingIndex].date || new Date().toLocaleDateString("ru-RU")) : new Date().toLocaleDateString("ru-RU")
    };

    if (editingIndex !== null) {
      projects[editingIndex] = projectData;
    } else {
      projects.unshift(projectData);
    }

    const updatedBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(projects, null, 2))));
    const putBody = { message: editingIndex !== null ? "Edit project" : "Add project", content: updatedBase64 };
    if (sha) putBody.sha = sha;

    await ghApi("projects.json", "PUT", putBody);
    await syncStaticPages(projects, [oldCategory, newCategory]);

    const wasEdit = editingIndex !== null;
    cancelEdit();
    showStatus(wasEdit ? "✅ Изменения сохранены! Обновится на сайте через 30 сек." : "✅ Готово! Проект опубликован!", "status-ok");
   
       loadManageList();
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  } finally {
    submitBtn.disabled = false;
  }
});

async function loadManageList() {
  const listEl = document.getElementById("manage-list");
  try {
    const res = await fetch("projects.json?v=" + Date.now());
    const projects = await res.json();
    if (!projects.length) {
      listEl.innerHTML = "<small style='color:#666;'>Пока нет ни одного проекта.</small>";
      return;
    }
    listEl.innerHTML = projects.map(function(p, idx) {
      const bg = p.hidden ? "#e0e0e0" : "#f9f9f9";
      const op = p.hidden ? "0.8" : "1";
      const mark = p.hidden ? "🙈 [СКРЫТ] " : "";
      const hideBtnBg = p.hidden ? "#47ed84" : "#f7e83e";
      const hideBtnText = p.hidden ? "👁️ Показать" : "🙈 Скрыть";
      return `
        <div style="border: 2px solid #333; padding: 10px; background: ${bg}; opacity: ${op};">
          <div style="font-weight: 800; font-size: 14px; margin-bottom: 6px;">${mark}${p.title}</div>
          <div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">
            <button type="button" onclick="reorderProject(${idx}, -1)" title="Поднять выше" style="background: #fff; color: #111; border: 2px solid #111; padding: 4px 8px; font-size: 13px; font-weight: 800; cursor: pointer;">
              ⬆️
            </button>
            <button type="button" onclick="reorderProject(${idx}, 1)" title="Опустить ниже" style="background: #fff; color: #111; border: 2px solid #111; padding: 4px 8px; font-size: 13px; font-weight: 800; cursor: pointer;">
              ⬇️
            </button>

            <select onchange="moveProject(${idx}, this.value)" style="padding: 4px; border: 2px solid #333; font-size: 13px; font-weight: 700;">
              <option value="obmer" ${p.category === "obmer" ? "selected" : ""}>📐 Обмеры</option>
              <option value="electrika" ${p.category === "electrika" ? "selected" : ""}>⚡ Электрика</option>
              <option value="avtonomka" ${p.category === "avtonomka" ? "selected" : ""}>🔋 Автономка</option>
              <option value="remont" ${p.category === "remont" ? "selected" : ""}>🦺 Ремонт</option>
            </select>
            <button type="button" onclick="startEditProject(${idx})" style="background: #69cafa; color: #111; border: 2px solid #111; padding: 4px 10px; font-size: 13px; font-weight: 700; cursor: pointer;">
              ✏️ Изменить
            </button>
            <button type="button" onclick="toggleHideProject(${idx})" style="background: ${hideBtnBg}; color: #111; border: 2px solid #111; padding: 4px 10px; font-size: 13px; font-weight: 700; cursor: pointer;">
              ${hideBtnText}
            </button>
            <button type="button" onclick="deleteProject(${idx})" style="background: #ff5252; color: #fff; border: 2px solid #111; padding: 4px 10px; font-size: 13px; font-weight: 700; cursor: pointer;">
              🗑️ Удалить
            </button>
          </div>
        </div>
      `;
    }).join("");
  } catch (e) {
    listEl.innerHTML = "<small style='color:#666;'>Список проектов пуст или загружается.</small>";
  }
}

async function moveProject(index, newCategory) {
  showStatus("⏳ Переношу проект...", "status-load");
  try {
    const existing = await ghApi("projects.json", "GET");
    const projects = JSON.parse(decodeURIComponent(escape(atob(existing.content))));
    const oldCategory = projects[index].category;
    projects[index].category = newCategory;
    const updatedBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(projects, null, 2))));
    await ghApi("projects.json", "PUT", { message: "Move project", content: updatedBase64, sha: existing.sha });
    await syncStaticPages(projects, [oldCategory, newCategory]);
    showStatus("✅ Проект перенесён!", "status-ok");
    loadManageList();
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  }
}

async function toggleHideProject(index) {
  showStatus("⏳ Меняю видимость...", "status-load");
  try {
    const existing = await ghApi("projects.json", "GET");
    const projects = JSON.parse(decodeURIComponent(escape(atob(existing.content))));
    projects[index].hidden = !projects[index].hidden;
    const updatedBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(projects, null, 2))));
    await ghApi("projects.json", "PUT", { message: "Toggle visibility", content: updatedBase64, sha: existing.sha });
    await syncStaticPages(projects, [projects[index].category]);
    showStatus(projects[index].hidden ? "🙈 Проект скрыт с сайта!" : "👁️ Проект снова виден!", "status-ok");
    loadManageList();
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  }
}

async function deleteProject(index) {
  if (!confirm("Точно удалить этот проект?")) return;
  showStatus("⏳ Удаляю проект...", "status-load");
  try {
    const existing = await ghApi("projects.json", "GET");
    const projects = JSON.parse(decodeURIComponent(escape(atob(existing.content))));
    const deletedCategory = projects[index].category;
    projects.splice(index, 1);
    const updatedBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(projects, null, 2))));
    await ghApi("projects.json", "PUT", { message: "Delete project", content: updatedBase64, sha: existing.sha });
    await syncStaticPages(projects, [deletedCategory]);
    showStatus("✅ Проект удалён!", "status-ok");
    loadManageList();
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  }
}

// Перемещение проекта выше или ниже внутри своего раздела
async function reorderProject(index, direction) {
  showStatus("⏳ Меняю порядок проектов...", "status-load");
  try {
    const existing = await ghApi("projects.json", "GET");
    const projects = JSON.parse(decodeURIComponent(escape(atob(existing.content))));
    const currentCat = projects[index].category;

    // Ищем ближайший проект из этой же категории в нужном направлении (-1 вверх, +1 вниз)
    let targetIndex = -1;
    for (let i = index + direction; i >= 0 && i < projects.length; i += direction) {
      if (projects[i].category === currentCat) {
        targetIndex = i;
        break;
      }
    }

    if (targetIndex === -1) {
      showStatus("ℹ️ Проект уже стоит на краю списка в этом разделе.", "status-load");
      return;
    }

    // Меняем проекты местами
    const temp = projects[index];
    projects[index] = projects[targetIndex];
    projects[targetIndex] = temp;

    const updatedBase64 = btoa(unescape(encodeURIComponent(JSON.stringify(projects, null, 2))));
    await ghApi("projects.json", "PUT", { message: "Reorder projects", content: updatedBase64, sha: existing.sha });
    await syncStaticPages(projects, [currentCat]);
    
    showStatus("✅ Порядок обновлён! На сайте изменится через 30 сек.", "status-ok");
    loadManageList();
  } catch (err) {
    showStatus("❌ " + err.message, "status-err");
  }
}

verifyAndOpenGate(localStorage.getItem(TOKEN_KEY), false);
loadManageList();
