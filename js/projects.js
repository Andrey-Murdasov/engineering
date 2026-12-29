document.addEventListener("DOMContentLoaded", () => {
  const container = document.getElementById("projects-container");
  if (!container) return;

  // Создаем лайтбокс со стрелками и счетчиком
  const overlay = document.createElement("div");
  overlay.className = "lightbox-overlay";
  overlay.innerHTML = `
    <button type="button" id="lb-prev" style="position:fixed;left:15px;top:50%;transform:translateY(-50%);background:#fff;border:3px solid #111;box-shadow:3px 3px 0 #111;font-size:26px;font-weight:900;padding:6px 14px;cursor:pointer;z-index:2010;">‹</button>
    <img id="lb-img" src="" alt="Просмотр объекта" style="max-width:90%;max-height:85vh;border:3px solid #fff;cursor:default;">
    <button type="button" id="lb-next" style="position:fixed;right:15px;top:50%;transform:translateY(-50%);background:#fff;border:3px solid #111;box-shadow:3px 3px 0 #111;font-size:26px;font-weight:900;padding:6px 14px;cursor:pointer;z-index:2010;">›</button>
    <div id="lb-counter" style="position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#111;color:#fff;padding:5px 14px;border:2px solid #fff;font-weight:700;font-size:14px;z-index:2010;"></div>
  `;
  document.body.appendChild(overlay);

  const overlayImg = document.getElementById("lb-img");
  const prevBtn = document.getElementById("lb-prev");
  const nextBtn = document.getElementById("lb-next");
  const counterEl = document.getElementById("lb-counter");

  let currentGallery = [];
  let currentIndex = 0;

  function showSlide(idx) {
    if (!currentGallery.length) return;
    currentIndex = (idx + currentGallery.length) % currentGallery.length;
    overlayImg.src = currentGallery[currentIndex];
    const isMulti = currentGallery.length > 1;
    prevBtn.style.display = isMulti ? "block" : "none";
    nextBtn.style.display = isMulti ? "block" : "none";
    counterEl.style.display = isMulti ? "block" : "none";
    counterEl.textContent = `${currentIndex + 1} / ${currentGallery.length}`;
  }

  function openLightbox(gallery, startIndex) {
    currentGallery = gallery;
    showSlide(startIndex);
    overlay.classList.add("active");
  }

  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("active");
  });

  prevBtn.addEventListener("click", (e) => { e.stopPropagation(); showSlide(currentIndex - 1); });
  nextBtn.addEventListener("click", (e) => { e.stopPropagation(); showSlide(currentIndex + 1); });

  document.addEventListener("keydown", (e) => {
    if (!overlay.classList.contains("active")) return;
    if (e.key === "ArrowLeft") showSlide(currentIndex - 1);
    if (e.key === "ArrowRight") showSlide(currentIndex + 1);
    if (e.key === "Escape") overlay.classList.remove("active");
  });

  let touchStartX = 0;
  overlay.addEventListener("touchstart", (e) => { touchStartX = e.changedTouches.screenX; }, { passive: true });
  overlay.addEventListener("touchend", (e) => {
    const diff = e.changedTouches.screenX - touchStartX;
    if (Math.abs(diff) > 40) showSlide(diff < 0 ? currentIndex + 1 : currentIndex - 1);
  }, { passive: true });

  // Подключаем интерактив к уже готовым карточкам в HTML
  container.querySelectorAll(".project-card").forEach(card => {
    const mainImgEl = card.querySelector(".main-card-img");
    if (!mainImgEl) return;

    const thumbs = Array.from(card.querySelectorAll("[data-idx]"));
    const imgs = thumbs.length > 0
      ? thumbs.map(t => t.getAttribute("src"))
      : [mainImgEl.getAttribute("src")];

    let activeIdx = 0;

    mainImgEl.addEventListener("click", () => openLightbox(imgs, activeIdx));

    thumbs.forEach(thumb => {
      thumb.addEventListener("click", () => {
        activeIdx = Number(thumb.dataset.idx);
        mainImgEl.src = imgs[activeIdx];
      });
    });
  });
});
