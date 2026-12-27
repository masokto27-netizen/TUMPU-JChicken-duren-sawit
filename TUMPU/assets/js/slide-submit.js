/**
 * Komponen reusable Slide-to-Submit warna #0F766E.
 * Mendukung sentuhan (mobile/iOS/Android), mouse drag (desktop), dan aksesibilitas keyboard.
 */
(function () {
  function initSlideToSubmit(container, options = {}) {
    if (!container) return null;

    const labelText = options.label || "Geser untuk Kirim Laporan";
    const loadingText = options.loadingLabel || "Mengirim laporan...";
    const doneText = options.doneLabel || "Laporan Terkirim!";
    const onConfirm = typeof options.onConfirm === "function" ? options.onConfirm : async () => {};

    container.classList.add("slide-submit");
    container.innerHTML = `
      <div class="slide-submit-fill"></div>
      <div class="slide-submit-label">
        <span class="slide-submit-shimmer">${labelText}</span>
      </div>
      <button type="button" class="slide-submit-handle" aria-label="${labelText}">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      </button>
    `;

    const fillEl = container.querySelector(".slide-submit-fill");
    const labelEl = container.querySelector(".slide-submit-label");
    const handleEl = container.querySelector(".slide-submit-handle");

    let isDragging = false;
    let isLocked = false;
    let startX = 0;
    let currentX = 0;

    function getMaxOffset() {
      const padding = 4;
      return Math.max(0, container.clientWidth - handleEl.offsetWidth - padding * 2);
    }

    function setPosition(offsetPx) {
      const max = getMaxOffset();
      const clamped = Math.max(0, Math.min(offsetPx, max));
      currentX = clamped;
      handleEl.style.left = `${4 + clamped}px`;
      fillEl.style.width = `${56 + clamped}px`;
      const progress = max > 0 ? clamped / max : 0;
      labelEl.style.opacity = String(Math.max(0, 1 - progress * 1.4));
    }

    function reset() {
      isLocked = false;
      isDragging = false;
      container.classList.remove("is-dragging", "is-loading", "is-done", "is-disabled");
      handleEl.innerHTML = `
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
        </svg>
      `;
      handleEl.style.display = "flex";
      labelEl.innerHTML = `<span class="slide-submit-shimmer">${labelText}</span>`;
      labelEl.style.opacity = "1";
      setPosition(0);
    }

    function setLoading() {
      isLocked = true;
      container.classList.remove("is-dragging");
      container.classList.add("is-loading");
      const max = getMaxOffset();
      handleEl.style.display = "none";
      fillEl.style.width = `${56 + max}px`;
      labelEl.style.opacity = "1";
      labelEl.innerHTML = `<span class="inline-flex items-center gap-2.5"><span class="tumpu-spinner"></span><span>${loadingText}</span></span>`;
    }

    function setDone(customText) {
      isLocked = true;
      container.classList.remove("is-dragging", "is-loading");
      container.classList.add("is-done");
      handleEl.style.display = "none";
      labelEl.style.opacity = "1";
      labelEl.innerHTML = `
        <span class="inline-flex items-center gap-2">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M4.5 12.75l6 6 9-13.5" />
          </svg>
          <span>${customText || doneText}</span>
        </span>
      `;
    }

    async function triggerConfirm() {
      setLoading();
      try {
        const result = await onConfirm();
        if (result === false) {
          reset();
          return;
        }
        setDone();
      } catch (err) {
        console.error(err);
        reset();
      }
    }

    function startDrag(clientX) {
      if (isLocked) return;
      isDragging = true;
      startX = clientX - currentX;
      container.classList.add("is-dragging");
    }

    function moveDrag(clientX) {
      if (!isDragging || isLocked) return;
      setPosition(clientX - startX);
    }

    function endDrag() {
      if (!isDragging || isLocked) return;
      isDragging = false;
      container.classList.remove("is-dragging");
      const max = getMaxOffset();
      if (max > 0 && currentX >= max * 0.82) {
        setPosition(max);
        triggerConfirm();
      } else {
        setPosition(0);
      }
    }

    // Pointer Events (bekerja mulus di mouse & touch modern)
    handleEl.addEventListener("pointerdown", (e) => {
      if (isLocked) return;
      handleEl.setPointerCapture(e.pointerId);
      startDrag(e.clientX);
    });

    handleEl.addEventListener("pointermove", (e) => {
      moveDrag(e.clientX);
    });

    handleEl.addEventListener("pointerup", () => endDrag());
    handleEl.addEventListener("pointercancel", () => endDrag());

    // Keyboard fallback (Enter / Space) untuk aksesibilitas desktop
    handleEl.addEventListener("keydown", (e) => {
      if (isLocked) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerConfirm();
      }
    });

    window.addEventListener("resize", () => {
      if (!isLocked) setPosition(0);
    });

    return { reset, setLoading, setDone };
  }

  window.TumpuSlideSubmit = { init: initSlideToSubmit };
})();
