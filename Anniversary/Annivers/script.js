(function () {
  "use strict";

  const content = window.loveStoryContent || {};
  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));

  const state = {
    reasons: [],
    activeReason: 0,
    countdownCelebrated: false,
    music: {
      context: null,
      timer: null,
      audio: null,
      usingTone: false,
      playing: false
    },
    distance: {
      started: false,
      frameId: null
    }
  };

  function normalizeCode(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[\s./_-]+/g, "");
  }

  function initGate() {
    const gate = $("#memoryGate");
    if (!gate) return;
    if (document.body.classList.contains("main-page")) {
      gate.hidden = true;
      document.body.classList.remove("gate-open");
      return;
    }

    initGateCountdown();

    if (!content.privacy || content.privacy.enabled === false || sessionStorage.getItem("anniversaryGateOpenV2") === "yes") {
      gate.hidden = true;
      document.body.classList.remove("gate-open");
      return;
    }

    document.body.classList.add("gate-open");
    const form = $("#gateForm");
    const input = $("#gateCode");
    const message = $("#gateMessage");
    const question = $("#gateQuestion");
    const allowed = (content.privacy.passcodes || []).map(normalizeCode);
    if (question && content.privacy.question) question.textContent = content.privacy.question;
    if (message && content.privacy.hint) message.textContent = content.privacy.hint;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const attempted = normalizeCode(input.value);
      if (allowed.includes(attempted)) {
        sessionStorage.setItem("anniversaryGateOpenV2", "yes");
        gate.hidden = true;
        document.body.classList.remove("gate-open");
        startHeroCanvas();
      } else {
        message.textContent = "Think of the name written all over Muarij's heart.";
        input.select();
      }
    });
  }

  function initGateCountdown() {
    const anniversary = new Date(content.importantDates.anniversary);
    const complete = $("#gateComplete");

    function tick() {
      const diff = anniversary - new Date();
      if (diff <= 0) {
        setText("gateDays", "0");
        setText("gateHours", "00");
        setText("gateMinutes", "00");
        setText("gateSeconds", "00");
        if (complete) complete.hidden = false;
        const gateCountdown = $("#gateCountdown");
        if (gateCountdown) gateCountdown.classList.add("complete");
        return;
      }

      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setText("gateDays", String(days));
      setText("gateHours", String(hours).padStart(2, "0"));
      setText("gateMinutes", String(minutes).padStart(2, "0"));
      setText("gateSeconds", String(seconds).padStart(2, "0"));
    }

    tick();
    setInterval(tick, 1000);
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el && value) el.textContent = value;
  }

  function initMainEntryScroll() {
    if (!document.body.classList.contains("main-page")) return;
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }

    const justUnlocked = sessionStorage.getItem("anniversaryJustUnlockedV2") === "yes";
    if (!justUnlocked) return;

    sessionStorage.removeItem("anniversaryJustUnlockedV2");
    if (window.location.hash) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    }

    const moveTop = () => window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    moveTop();
    requestAnimationFrame(moveTop);
    window.addEventListener("load", moveTop, { once: true });
  }

  function hydrateStaticCopy() {
    const names = content.names || {};
    setText("brandText", names.you ? `For ${names.you}` : "One Year");
    setText("heroKicker", content.hero && content.hero.kicker);
    setText("heroTitle", content.hero && content.hero.title);
    setText("heroCopy", content.hero && content.hero.copy);
    setText("distanceTitle", content.distance && content.distance.title);
    setText("distanceCopy", content.distance && content.distance.copy);
    setText("finaleTitle", content.finale && content.finale.title);
    setText("finaleCopy", content.finale && content.finale.copy);
  }

  function daysSinceStart() {
    const start = new Date(content.importantDates.firstDay);
    const now = new Date();
    const diff = now - start;
    return Math.max(0, Math.floor(diff / 86400000));
  }

  function photoSources(path) {
    const value = String(path || "").trim();
    if (!value) return [];
    if (/\.(avif|gif|jpe?g|png|webp)$/i.test(value)) return [value];
    return ["jpg", "png", "webp", "jpeg"].map((extension) => `${value}.${extension}`);
  }

  function renderPhotoFrame(photo, className, fallbackLabel) {
    const sources = photoSources(photo && photo.image);
    const label = fallbackLabel || (photo && photo.alt) || "Photo";
    const placeholder = `<span class="photo-placeholder" aria-hidden="true"></span>`;
    if (!sources.length) {
      return `<div class="${className} photo-frame is-empty" data-fallback="${escapeAttribute(label)}">${placeholder}</div>`;
    }

    return `
      <div class="${className} photo-frame has-image" data-fallback="${escapeAttribute(label)}">
        <img data-photo data-source-index="0" data-sources="${escapeAttribute(sources.join("|"))}" src="${escapeAttribute(sources[0])}" alt="${escapeAttribute((photo && photo.alt) || label)}">
        ${placeholder}
      </div>
    `;
  }

  function bindImageFallback(container) {
    if (!container) return;
    container.querySelectorAll("img[data-photo]").forEach((img) => {
      if (img.dataset.bound === "true") return;
      img.dataset.bound = "true";

      img.addEventListener("load", () => {
        const frame = img.closest(".photo-frame");
        if (!frame) return;
        frame.classList.add("is-loaded");
        frame.classList.remove("is-empty");
        img.hidden = false;
      });

      img.addEventListener("error", () => {
        const sources = (img.dataset.sources || "").split("|").filter(Boolean);
        const nextIndex = Number(img.dataset.sourceIndex || "0") + 1;
        if (nextIndex < sources.length) {
          img.dataset.sourceIndex = String(nextIndex);
          img.src = sources[nextIndex];
          return;
        }

        const frame = img.closest(".photo-frame");
        if (frame) {
          frame.classList.add("is-empty");
          frame.classList.remove("is-loaded");
        }
        img.hidden = true;
      });
    });
  }

  function initCountdown() {
    const anniversary = new Date(content.importantDates.anniversary);
    const anniversaryLabel = content.importantDates.anniversaryLabel || "May 27, 2026";

    function tick() {
      const diff = anniversary - new Date();
      const title = $("#countdownTitle");
      const message = $("#countdownMessage");
      const section = $("#countdown");
      const finale = $("#countdownFinale");

      if (diff <= 0) {
        setText("daysLeft", "0");
        setText("hoursLeft", "00");
        setText("minutesLeft", "00");
        setText("secondsLeft", "00");
        if (title) title.textContent = `Happy first anniversary, my love.`;
        if (message) message.textContent = `Finally, we made it to ${anniversaryLabel}. It is our time, Kaynaaat.`;
        if (section) section.classList.add("countdown-complete");
        if (finale) finale.hidden = false;
        startCountdownCelebration();
        return;
      }

      if (section) section.classList.remove("countdown-complete");
      if (finale) finale.hidden = true;

      const days = Math.floor(diff / 86400000);
      const hours = Math.floor((diff % 86400000) / 3600000);
      const minutes = Math.floor((diff % 3600000) / 60000);
      const seconds = Math.floor((diff % 60000) / 1000);
      setText("daysLeft", String(days));
      setText("hoursLeft", String(hours).padStart(2, "0"));
      setText("minutesLeft", String(minutes).padStart(2, "0"));
      setText("secondsLeft", String(seconds).padStart(2, "0"));
    }

    tick();
    setInterval(tick, 1000);
  }

  function startCountdownCelebration() {
    const celebration = $("#countdownCelebration");
    if (!celebration || state.countdownCelebrated) return;
    state.countdownCelebrated = true;
    const icons = ["&#10084;", "&#10047;", "&#10024;", "&#127881;"];
    celebration.innerHTML = Array.from({ length: 22 }, (_, index) => {
      const icon = icons[index % icons.length];
      const x = 4 + ((index * 17) % 92);
      const delay = (index % 8) * 0.18;
      const size = 18 + (index % 5) * 3;
      return `<span style="--x:${x}%; --delay:${delay}s; --size:${size}px">${icon}</span>`;
    }).join("");
  }

  function renderStats() {
    const row = $("#statsRow");
    if (!row) return;
    const stats = (content.stats || []).map((item) => {
      const value = item.value === "auto-days" ? `${daysSinceStart()} days` : item.value;
      return { label: item.label, value, photoKey: item.photoKey };
    });

    row.innerHTML = stats
      .map((item) => {
        const profilePhoto = item.photoKey && content.profilePhotos ? content.profilePhotos[item.photoKey] : null;
        const photo = profilePhoto
          ? renderPhotoFrame(profilePhoto, "stat-photo", profilePhoto.alt || item.value)
          : "";
        return `
        <div class="stat-tile${photo ? " with-photo" : ""}">
          ${photo}
          <div class="stat-copy">
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(item.value)}</strong>
          </div>
        </div>
      `;
      })
      .join("");
    bindImageFallback(row);
  }

  function renderTimeline() {
    const timeline = $("#timeline");
    if (!timeline) return;

    timeline.innerHTML = (content.timeline || [])
      .map((item, index) => {
        const photo = renderPhotoFrame(
          { image: item.image, alt: item.title },
          "story-photo",
          item.tag || "Memory"
        );
        return `
        <article class="story-card">
          <div class="story-pin" aria-hidden="true"></div>
          <div class="story-body">
            <div class="story-meta">
              <span>${escapeHtml(item.date)}</span>
              <span class="story-tag">${escapeHtml(item.tag || "Memory")}</span>
            </div>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.body)}</p>
            <button class="story-toggle" type="button" data-story="${index}" aria-expanded="false">
              Open memory
            </button>
            <div class="story-extra" id="story-extra-${index}" hidden>
              ${photo}
              <div>
                <strong>${escapeHtml(item.revealTitle || "A little memory")}</strong>
                <p>${escapeHtml(item.reveal || "This memory is waiting for your real words.")}</p>
                <em>${escapeHtml(item.caption || "")}</em>
              </div>
            </div>
          </div>
        </article>
      `;
      })
      .join("");
    bindImageFallback(timeline);

    if (!timeline.dataset.bound) {
      timeline.dataset.bound = "true";
      timeline.addEventListener("click", (event) => {
        const button = event.target.closest(".story-toggle");
        if (!button) return;
        const index = button.dataset.story;
        const panel = document.getElementById(`story-extra-${index}`);
        if (!panel) return;
        const isOpen = panel.hidden;
        panel.hidden = !isOpen;
        button.setAttribute("aria-expanded", String(isOpen));
        button.textContent = isOpen ? "Close memory" : "Open memory";
      });
    }
  }

  function renderUniverse() {
    const grid = $("#universeGrid");
    if (!grid) return;
    grid.innerHTML = (content.universe || [])
      .map((item, index) => `
        <article class="universe-card">
          <span class="universe-mark" aria-hidden="true">${String(index + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.body)}</p>
        </article>
      `)
      .join("");
  }

  function renderSimpleCards(selector, items, className) {
    const grid = $(selector);
    if (!grid) return;
    grid.innerHTML = (items || [])
      .map((item) => `
        <article class="${className}">
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.body)}</p>
        </article>
      `)
      .join("");
  }

  function generateReasons() {
    const seed = [
      ...(content.priorityReasons || []),
      ...(content.reasonsSeed || [])
    ];
    const detailBank = [
      "the first text that made May 27 unforgettable",
      "your voice on the calls that felt too short",
      "your laugh when the conversation became easy",
      "the way you roasted my old photos",
      "the small details we learned about each other",
      "the emotional connection that grew quietly",
      "the meeting that stayed with me afterwards",
      "your worry when my phone broke",
      "the Kashmir signal outage that sent my heart into prayer",
      "the confession that did not need perfect words",
      "the moment I knew you were my do or die",
      "the courage I found in front of my parents",
      "the dua I made when I cried for you",
      "the day I held your hand",
      "the way you hid yourself in me",
      "the memory of holding your face",
      "the peace in your smile",
      "your sensitive heart",
      "your pure soul",
      "your Bollywood kind of romance",
      "your love for rain",
      "your white roses and daisies",
      "your Chinese food happiness",
      "your yogurt habit that became cute to me",
      "your crazy socks",
      "your black, white, lilac, and navy world",
      "your Potterhead magic",
      "your strength in Saudi Arabia",
      "the way distance proved what was real",
      "the way you changed my priorities",
      "the way you made me think about deen",
      "the future I imagine with you",
      "the next 50 or 60 years in my head",
      "the way you make loyalty feel natural",
      "the way you make gentleness feel powerful",
      "the way your name feels like home",
      "the way every hard day became proof"
    ];
    const frames = [
      (detail) => `I love ${detail}, because it belongs to the story only we can tell.`,
      (detail) => `I love how ${detail} still finds a way to make my heart softer.`,
      (detail) => `I love remembering ${detail} when distance tries to make the day feel heavy.`,
      (detail) => `I love that ${detail} became one more proof that this was real.`,
      (detail) => `I love the version of me that exists because of ${detail}.`,
      (detail) => `I love how ${detail} makes ordinary time feel personal to us.`,
      (detail) => `I love that even after everything, ${detail} still makes me choose you more clearly.`,
      (detail) => `I love the tenderness inside ${detail}, because it reminds me why you are different.`,
      (detail) => `I love that ${detail} is not just a memory; it is part of my future with you.`,
      (detail) => `I love how ${detail} turns missing you into gratitude for having you.`
    ];

    const reasons = [];
    const seen = new Set();
    const addReason = (reason) => {
      const normalized = String(reason || "").trim().toLowerCase();
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      reasons.push(reason);
    };

    seed.forEach(addReason);
    let index = 0;
    while (reasons.length < 365 && index < 1200) {
      const detail = detailBank[index % detailBank.length];
      const frame = frames[Math.floor(index / detailBank.length) % frames.length];
      addReason(frame(detail));
      index += 1;
    }

    while (reasons.length < 365) {
      const day = reasons.length + 1;
      addReason(`I love you in reason ${String(day).padStart(3, "0")}, because even this list still feels smaller than what you mean to me.`);
    }
    return reasons;
  }

  function renderReasons() {
    state.reasons = generateReasons();
    const grid = $("#heartGrid");
    if (!grid) return;

    const fragment = document.createDocumentFragment();
    state.reasons.forEach((reason, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "heart-button";
      button.dataset.day = String(index + 1).padStart(3, "0");
      button.setAttribute("aria-label", `Open reason ${index + 1}`);
      button.addEventListener("click", () => showReason(index, { popup: false }));      fragment.appendChild(button);
    });
    grid.appendChild(fragment);
    showReason(0, { popup: false });
  }

  function showReason(index, options = {}) {
    state.activeReason = index;
    const reason = state.reasons[index];
    const spotlight = $("#reasonSpotlight");
    if (spotlight) {
      spotlight.innerHTML = `
        <span>Reason ${String(index + 1).padStart(3, "0")}</span>
        <p>${escapeHtml(reason)}</p>
      `;
    }
    $$(".heart-button").forEach((button, buttonIndex) => {
      button.classList.toggle("active", buttonIndex === index);
    });
    if (options.popup) openReasonModal(index, reason);
  }

  function initReasonControls() {
    const random = $("#randomReason");
    const all = $("#showAllReasons");

    if (random) {
      random.addEventListener("click", () => {
        const index = Math.floor(Math.random() * state.reasons.length);
        showReason(index, { popup: false });
      });
    }

    if (all) {
      all.addEventListener("click", () => {
        $("#heartGrid").scrollIntoView({ behavior: "smooth", block: "start" });
      });
    }
  }

  function renderLetter() {
    const letter = $("#loveLetter");
    const envelope = $("#letterEnvelope");
    if (!letter || !envelope) return;

    const data = content.letter || {};
    const paragraphs = (data.paragraphs || []).map((text) => `<p>${escapeHtml(text)}</p>`).join("");
    letter.innerHTML = `
      <h3>${escapeHtml(data.greeting || "My love,")}</h3>
      ${paragraphs}
      <p class="letter-signature">${escapeHtml(data.closing || "Always yours.")}</p>
    `;

    envelope.addEventListener("click", () => {
      const isOpen = envelope.classList.toggle("open");
      envelope.setAttribute("aria-expanded", String(isOpen));
      letter.hidden = !isOpen;
      if (isOpen) {
        setTimeout(() => letter.scrollIntoView({ behavior: "smooth", block: "center" }), 220);
      }
    });
  }

  function renderInsecurityNote() {
    const note = $("#insecurityNote");
    if (!note) return;
    const data = content.insecurityNote || {};
    setText("insecurityTitle", data.title);
    note.innerHTML = (data.body || [])
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  }

  function renderOpenWhen() {
    const grid = $("#openWhenGrid");
    if (!grid) return;
    grid.innerHTML = "";
    (content.openWhen || []).forEach((item) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "open-card";
      button.innerHTML = `<h3>${escapeHtml(item.title)}</h3><p>Tap to open this message.</p>`;
      button.addEventListener("click", () => openModal(item.title, item.message, "Open when"));
      grid.appendChild(button);
    });
  }

  function renderGallery() {
    const grid = $("#galleryGrid");
    if (!grid) return;
    grid.innerHTML = (content.gallery || [])
      .map((item) => {
        const image = item.video
  ? `<div class="gallery-visual photo-frame has-image">
       <video src="${item.video}" autoplay muted loop playsinline style="width:100%;height:100%;object-fit:cover;border-radius:inherit;"></video>
     </div>`
  : renderPhotoFrame(
      { image: item.image, alt: item.title },
      "gallery-visual",
      "Add photo"
    );
        return `
          <article class="gallery-card${item.image ? " has-image" : ""}">
            ${image}
            <div class="gallery-text">
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.caption)}</p>
            </div>
          </article>
        `;
      })
      .join("");
    bindImageFallback(grid);
  }

  function initPromises() {
    const promises = content.promises || [];
    const card = $("#promiseCard");
    const button = $("#promiseButton");
    if (!card || !button || !promises.length) return;

    button.addEventListener("click", () => {
      const promise = promises[Math.floor(Math.random() * promises.length)];
      card.innerHTML = `<span>Promise</span><p>${escapeHtml(promise)}</p>`;
    });
  }

  function initReply() {
    const form = $("#replyForm");
    const textarea = $("#replyText");
    const status = $("#replyStatus");
    const email = $("#replyEmail");
    if (!form || !textarea) return;

    textarea.value = localStorage.getItem("anniversaryReply") || "";
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      localStorage.setItem("anniversaryReply", textarea.value);
      if (status) status.textContent = "Saved in this browser on this device. It has not been sent anywhere.";
    });

    if (email) {
      email.addEventListener("click", () => {
        const message = textarea.value.trim();
        if (!message) {
          if (status) status.textContent = "Write something first, then prepare the email.";
          textarea.focus();
          return;
        }
        localStorage.setItem("anniversaryReply", message);
        const subject = encodeURIComponent("A little reply from Kaynaaat");
        const body = encodeURIComponent(message);
        window.location.href = `mailto:?subject=${subject}&body=${body}`;
      });
    }
  }

  function initClocks() {
    const localClock = $("#localClock");
    const riyadhClock = $("#riyadhClock");

    function tick() {
      const now = new Date();
      if (localClock) {
        localClock.textContent = new Intl.DateTimeFormat([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "Asia/Karachi"
        }).format(now);
      }
      if (riyadhClock) {
        riyadhClock.textContent = new Intl.DateTimeFormat([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
          timeZone: "Asia/Riyadh"
        }).format(now);
      }
    }

    tick();
    setInterval(tick, 1000);
  }

  function initModals() {
    const close = $("#modalClose");
    const modal = $("#messageModal");
    if (close) close.addEventListener("click", closeModal);
    if (modal) {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeModal();
      });
    }

    const surprise = $("#surpriseButton");
    if (surprise) {
      surprise.addEventListener("click", () => {
        const data = content.hero.surprise;
        openModal(data.title, data.message, "A small surprise");
      });
    }

    initReasonModal();
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      closeModal();
      closeReasonModal();
    });
  }

  function openModal(title, message, kicker) {
    setText("modalKicker", kicker || "For you");
    setText("modalTitle", title);
    setText("modalBody", message);
    const modal = $("#messageModal");
    if (modal) modal.hidden = false;
  }

  function closeModal() {
    const modal = $("#messageModal");
    if (modal) modal.hidden = true;
  }

  function initReasonModal() {
    const modal = $("#reasonModal");
    const close = $("#reasonModalClose");
    if (close) {
      close.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        closeReasonModal();
      });
    }
    if (modal) {
      modal.addEventListener("click", (event) => {
        if (event.target === modal) closeReasonModal();
      });
    }
    document.addEventListener("click", (event) => {
      if (event.target.closest && event.target.closest("#reasonModalClose")) {
        event.preventDefault();
        closeReasonModal();
      }
    });
  }

  function openReasonModal(index, reason) {
    setText("reasonModalTitle", `Reason ${String(index + 1).padStart(3, "0")}`);
    setText("reasonModalBody", reason);
    const modal = $("#reasonModal");
    if (!modal) return;
    modal.hidden = false;
    modal.classList.remove("show");
    requestAnimationFrame(() => modal.classList.add("show"));
  }

  function closeReasonModal() {
    const modal = $("#reasonModal");
    if (!modal || modal.hidden) return;
    modal.classList.remove("show");
    setTimeout(() => {
      if (!modal.classList.contains("show")) modal.hidden = true;
    }, 180);
  }

  function initMusic() {
    const toggle = $("#musicToggle");
    if (!toggle) return;
    state.music.audio = createConfiguredAudio();

    toggle.addEventListener("click", async () => {
      if (state.music.playing) {
        stopMusic();
      } else {
        await startMusic();
      }
      syncMusicToggle(toggle);
    });
  }

  function createConfiguredAudio() {
    const config = content.music || {};
    const sources = Array.isArray(config.sources)
      ? config.sources
      : (config.source ? [config.source] : []);
    if (!sources.length) return null;

    const audio = document.createElement("audio");
    audio.loop = config.loop !== false;
    audio.preload = "auto";
    audio.volume = typeof config.volume === "number" ? config.volume : 0.72;

    sources.forEach((src) => {
      const source = document.createElement("source");
      source.src = src;
      source.type = audioTypeForSource(src);
      audio.appendChild(source);
    });

    audio.addEventListener("pause", () => {
      if (!state.music.usingTone) state.music.playing = false;
    });

    return audio;
  }

  function audioTypeForSource(src) {
    const extension = String(src || "").split(".").pop().toLowerCase();
    if (extension === "mp3") return "audio/mpeg";
    if (extension === "m4a") return "audio/mp4";
    if (extension === "ogg") return "audio/ogg";
    if (extension === "wav") return "audio/wav";
    return "";
  }

  function syncMusicToggle(toggle) {
    if (!toggle) return;
    toggle.classList.toggle("playing", state.music.playing);
    toggle.setAttribute("aria-label", state.music.playing ? "Pause music" : "Play music");
    toggle.title = state.music.playing ? "Pause music" : "Play music";
  }

  async function startMusic() {
    if (state.music.audio) {
      try {
        state.music.usingTone = false;
        await Promise.race([
          state.music.audio.play(),
          new Promise((_, reject) => setTimeout(() => reject(new Error("audio-timeout")), 1200))
        ]);
        state.music.playing = true;
        return;
      } catch (error) {
        state.music.audio.pause();
        state.music.usingTone = true;
      }
    }

    await startToneMusic();
  }

  async function startToneMusic() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!state.music.context) state.music.context = new AudioContext();
    const context = state.music.context;
    if (context.state === "suspended") await context.resume();
    state.music.playing = true;
    state.music.usingTone = true;

    const notes = [261.63, 329.63, 392, 523.25, 392, 329.63];
    let step = 0;
    const playNote = () => {
      if (!state.music.playing) return;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = "sine";
      osc.frequency.value = notes[step % notes.length];
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.045, context.currentTime + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.85);
      osc.connect(gain);
      gain.connect(context.destination);
      osc.start();
      osc.stop(context.currentTime + 0.9);
      step += 1;
    };

    playNote();
    state.music.timer = setInterval(playNote, 620);
  }

  function stopMusic() {
    state.music.playing = false;
    state.music.usingTone = false;
    if (state.music.audio) state.music.audio.pause();
    if (state.music.timer) clearInterval(state.music.timer);
    state.music.timer = null;
  }

  function initFinale() {
    const burst = $("#loveBurst");
    const print = $("#printPage");
    if (burst) {
      burst.addEventListener("click", () => {
        createLoveBurst();
        const finale = content.finale || {};
        setTimeout(() => {
          openModal(finale.surpriseTitle || "I love you", finale.surpriseMessage || "I love you, always.", "From Muarij");
        }, 280);
      });
    }
    if (print) print.addEventListener("click", () => window.print());
  }

  function createLoveBurst() {
    const canvas = $("#finaleCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const particles = Array.from({ length: 90 }, () => ({
      x: rect.width / 2,
      y: rect.height / 2,
      vx: (Math.random() - 0.5) * 7,
      vy: (Math.random() - 0.7) * 7,
      size: 5 + Math.random() * 9,
      life: 80 + Math.random() * 40,
      color: ["#d7b75f", "#c68fff", "#263d67", "#fffdf8"][Math.floor(Math.random() * 4)]
    }));

    function frame() {
      ctx.clearRect(0, 0, rect.width, rect.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.life -= 1;
        drawHeart(ctx, p.x, p.y, p.size, p.color, Math.max(0, p.life / 100));
      });
      if (particles.some((p) => p.life > 0)) requestAnimationFrame(frame);
    }
    frame();
  }

  function drawHeart(ctx, x, y, size, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = color;
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.beginPath();
    ctx.arc(-size / 2, 0, size / 2, 0, Math.PI * 2);
    ctx.arc(0, -size / 2, size / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawFlower(ctx, x, y, size, color, alpha, rotation) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i += 1) {
      ctx.rotate((Math.PI * 2) / 5);
      ctx.beginPath();
      ctx.ellipse(size, 0, size * 0.8, size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#fffdf8";
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function startHeroCanvas() {
    if (prefersReducedMotion) {
      drawStaticHero($("#heroCanvas"));
      drawStaticHero($("#gateCanvas"));
      drawDistanceCanvas();
      return;
    }
    animateSky($("#heroCanvas"), "hero");
    animateSky($("#gateCanvas"), "gate");
    startDistanceCanvas();
  }

  function animateSky(canvas, mode) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let stars = [];
    let threads = [];
    let rain = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      stars = Array.from({ length: mode === "hero" ? 130 : 90 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2.1,
        speed: 0.08 + Math.random() * 0.22,
        phase: Math.random() * Math.PI * 2,
        color: ["#fffdf8", "#d7b75f", "#bfa4ff", "#c68fff"][Math.floor(Math.random() * 4)]
      }));
      threads = Array.from({ length: 8 }, (_, index) => ({
        offset: index / 8,
        speed: 0.001 + Math.random() * 0.0015
      }));
      rain = Array.from({ length: mode === "hero" ? 88 : 58 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        length: 12 + Math.random() * 28,
        speed: 1.4 + Math.random() * 2.8,
        alpha: 0.1 + Math.random() * 0.22,
        heart: Math.random() > 0.74,
        flower: Math.random() > 0.9
      }));
    }

    function frame(time) {
      drawNight(ctx, width, height);
      drawSoftRain(ctx, width, height, rain);
      stars.forEach((star) => {
        const alpha = 0.45 + Math.sin(time * 0.0015 + star.phase) * 0.24;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
        star.y += star.speed;
        if (star.y > height + 6) {
          star.y = -6;
          star.x = Math.random() * width;
        }
      });
      ctx.globalAlpha = 1;
      drawConnectedHearts(ctx, width, height, time, threads);
      requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(frame);
  }

  function drawStaticHero(canvas) {
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawNight(ctx, rect.width, rect.height);
    drawConnectedHearts(ctx, rect.width, rect.height, 0, []);
  }

  function drawNight(ctx, width, height) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#080912");
    gradient.addColorStop(0.45, "#17112b");
    gradient.addColorStop(1, "#111936");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(191, 164, 255, 0.12)";
    for (let i = 0; i < 5; i += 1) {
      ctx.fillRect(width * (0.12 + i * 0.18), 0, 1, height);
    }
  }

  function drawSoftRain(ctx, width, height, rain) {
    ctx.save();
    rain.forEach((drop) => {
      if (drop.flower) {
        drawFlower(ctx, drop.x, drop.y, 5.5, "#d7b75f", drop.alpha + 0.12, drop.spin || 0);
      } else if (drop.heart) {
        drawHeart(ctx, drop.x, drop.y, 5, "#fffdf8", drop.alpha + 0.1);
      } else {
        ctx.globalAlpha = drop.alpha;
        ctx.strokeStyle = "#fffdf8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 4, drop.y + drop.length);
        ctx.stroke();
      }
      drop.x -= 0.22;
      drop.y += drop.speed;
      drop.spin = (drop.spin || 0) + 0.04;
      if (drop.y > height + 36) {
        drop.y = -36;
        drop.x = Math.random() * width;
      }
    });
    ctx.restore();
  }

  function drawConnectedHearts(ctx, width, height, time, threads) {
    const left = { x: width * 0.68, y: height * 0.42 };
    const right = { x: width * 0.86, y: height * 0.58 };

    ctx.save();
    ctx.strokeStyle = "rgba(215, 183, 95, 0.56)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.bezierCurveTo(width * 0.74, height * 0.26, width * 0.81, height * 0.72, right.x, right.y);
    ctx.stroke();

    threads.forEach((thread) => {
      const t = (thread.offset + time * thread.speed) % 1;
      const p = cubicPoint(left, { x: width * 0.74, y: height * 0.26 }, { x: width * 0.81, y: height * 0.72 }, right, t);
      ctx.fillStyle = "rgba(255, 253, 248, 0.76)";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    });

    drawHeart(ctx, left.x, left.y, 22, "#c68fff", 0.9);
    drawHeart(ctx, right.x, right.y, 28, "#d7b75f", 0.95);
    drawHeart(ctx, width * 0.78, height * 0.48, 12, "#fffdf8", 0.42);
    drawHeart(ctx, width * 0.92, height * 0.36, 10, "#bfa4ff", 0.34);
    ctx.restore();
  }

  function cubicPoint(a, b, c, d, t) {
    const mt = 1 - t;
    return {
      x: mt ** 3 * a.x + 3 * mt ** 2 * t * b.x + 3 * mt * t ** 2 * c.x + t ** 3 * d.x,
      y: mt ** 3 * a.y + 3 * mt ** 2 * t * b.y + 3 * mt * t ** 2 * c.y + t ** 3 * d.y
    };
  }

  function drawDistanceCanvas() {
    const canvas = $("#distanceCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.floor(rect.width * dpr);
    canvas.height = Math.floor(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const width = rect.width;
    const height = rect.height;
    renderDistanceScene(ctx, width, height, 0, createDistanceRain(width, height), false);
  }

  function startDistanceCanvas() {
    const canvas = $("#distanceCanvas");
    if (!canvas || state.distance.started) return;
    state.distance.started = true;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let rainDrops = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rainDrops = createDistanceRain(width, height);
    }

    function frame(time) {
      renderDistanceScene(ctx, width, height, time, rainDrops, true);
      state.distance.frameId = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    state.distance.frameId = requestAnimationFrame(frame);
  }

  function createDistanceRain(width, height) {
    return Array.from({ length: 58 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      length: 10 + Math.random() * 22,
      speed: 0.8 + Math.random() * 1.8,
      alpha: 0.1 + Math.random() * 0.2,
      heart: Math.random() > 0.76,
      flower: Math.random() > 0.88,
      spin: Math.random() * Math.PI * 2
    }));
  }

  function renderDistanceScene(ctx, width, height, time, rainDrops, animated) {
    drawNight(ctx, width, height);
    if (animated) {
      drawSoftRain(ctx, width, height, rainDrops);
    } else {
      drawDistanceRainStatic(ctx, rainDrops);
    }

    ctx.fillStyle = "rgba(255, 253, 248, 0.08)";
    ctx.beginPath();
    ctx.arc(width * 0.78, height * 0.18, 34 + Math.sin(time * 0.0014) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255, 253, 248, 0.14)";
    ctx.beginPath();
    ctx.arc(width * 0.8, height * 0.16, 22, 0, Math.PI * 2);
    ctx.fill();

    const from = { x: width * 0.27, y: height * 0.58 };
    const to = { x: width * 0.72, y: height * 0.42 };

    drawCountryCard(ctx, width * 0.08, height * 0.4, width * 0.34, height * 0.34, "Pakistan", "#c68fff");
    drawCountryCard(ctx, width * 0.58, height * 0.25, width * 0.34, height * 0.34, "Saudi Arabia", "#d7b75f");

    ctx.strokeStyle = "rgba(215, 183, 95, 0.95)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 9]);
    ctx.lineDashOffset = animated ? -time * 0.035 : 0;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.bezierCurveTo(width * 0.38, height * 0.18, width * 0.56, height * 0.72, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < 9; i += 1) {
      const t = animated ? ((i / 9) + time * 0.00012) % 1 : i / 8;
      const p = cubicPoint(from, { x: width * 0.38, y: height * 0.18 }, { x: width * 0.56, y: height * 0.72 }, to, t);
      const size = 6 + Math.sin(time * 0.004 + i) * 1.8;
      drawHeart(ctx, p.x, p.y, size, i % 2 ? "#fffdf8" : "#c68fff", 0.74);
    }

    drawMapPoint(ctx, from.x, from.y, content.distance.fromLabel || "Muarij - Pakistan", "#c68fff", time);
    drawMapPoint(ctx, to.x, to.y, content.distance.toLabel || "Kaynaaat - Saudi Arabia", "#d7b75f", time + 420);

    ctx.fillStyle = "rgba(255, 253, 248, 0.72)";
    ctx.font = "700 14px Segoe UI, Arial";
    ctx.fillText("Same moon. Same rain. Same prayer. Same love.", 26, height - 30);
  }

  function drawDistanceRainStatic(ctx, rainDrops) {
    ctx.save();
    rainDrops.forEach((drop) => {
      if (drop.flower) {
        drawFlower(ctx, drop.x, drop.y, 5, "#d7b75f", drop.alpha + 0.12, drop.spin || 0);
      } else if (drop.heart) {
        drawHeart(ctx, drop.x, drop.y, 5, "#fffdf8", drop.alpha + 0.1);
      } else {
        ctx.globalAlpha = drop.alpha;
        ctx.strokeStyle = "#fffdf8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 4, drop.y + drop.length);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  function drawCountryCard(ctx, x, y, width, height, label, color) {
    ctx.save();
    ctx.fillStyle = "rgba(255, 253, 248, 0.08)";
    ctx.strokeStyle = "rgba(255, 253, 248, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, width, height, 18);
    } else {
      ctx.rect(x, y, width, height);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.moveTo(x + width * 0.2, y + height * 0.52);
    ctx.bezierCurveTo(x + width * 0.28, y + height * 0.18, x + width * 0.52, y + height * 0.16, x + width * 0.66, y + height * 0.34);
    ctx.bezierCurveTo(x + width * 0.86, y + height * 0.58, x + width * 0.58, y + height * 0.86, x + width * 0.34, y + height * 0.76);
    ctx.bezierCurveTo(x + width * 0.2, y + height * 0.7, x + width * 0.14, y + height * 0.6, x + width * 0.2, y + height * 0.52);
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.fillStyle = "#fffdf8";
    ctx.font = "800 16px Segoe UI, Arial";
    ctx.fillText(label, x + 18, y + height - 22);
    ctx.restore();
  }

  function drawMapPoint(ctx, x, y, label, color, time) {
    const pulse = 1 + Math.sin(time * 0.004) * 0.12;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 22 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 12 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 253, 248, 0.8)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fffdf8";
    ctx.font = "800 14px Segoe UI, Arial";
    ctx.fillText(label, x + 18, y + 5);
    ctx.restore();
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttribute(value) {
    return escapeHtml(value).replace(/`/g, "&#096;");
  }

  function boot() {
    initMainEntryScroll();
    hydrateStaticCopy();
    initGate();
    initCountdown();
    renderStats();
    renderUniverse();
    renderTimeline();
    renderSimpleCards("#feelingsGrid", content.feelings, "feeling-card");
    renderSimpleCards("#hardTimesGrid", content.hardTimes, "hard-card");
    renderReasons();
    initReasonControls();
    renderInsecurityNote();
    renderLetter();
    renderOpenWhen();
    renderGallery();
    initPromises();
    renderSimpleCards("#futureGrid", content.future, "future-card");
    initReply();
    initClocks();
    initModals();
    initMusic();
    initFinale();
    startHeroCanvas();
  }

  boot();
})();
