(function () {
  "use strict";

  const content = window.loveStoryContent || {};
  const $ = (selector) => document.querySelector(selector);

  function normalizeCode(value) {
    return String(value || "")
      .trim()
      .toLowerCase()
      .replace(/[\s./_-]+/g, "");
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function initGate() {
    const form = $("#gateForm");
    const input = $("#gateCode");
    const message = $("#gateMessage");
    const question = $("#gateQuestion");
    const allowed = (content.privacy && content.privacy.passcodes ? content.privacy.passcodes : ["kaynat"]).map(normalizeCode);

    if (question && content.privacy && content.privacy.question) question.textContent = content.privacy.question;
    if (message && content.privacy && content.privacy.hint) message.textContent = content.privacy.hint;

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (allowed.includes(normalizeCode(input.value))) {
        sessionStorage.setItem("anniversaryGateOpenV2", "yes");
        sessionStorage.setItem("anniversaryJustUnlockedV2", "yes");
        window.location.href = "main.html";
      } else {
        message.textContent = "Think of the name written all over Muarij's heart.";
        input.select();
      }
    });
  }

  function initGateCountdown() {
    const anniversary = new Date(content.importantDates.anniversary);
    const complete = $("#gateComplete");
    const gateCountdown = $("#gateCountdown");

    function tick() {
      const diff = anniversary - new Date();
      if (diff <= 0) {
        setText("gateDays", "0");
        setText("gateHours", "00");
        setText("gateMinutes", "00");
        setText("gateSeconds", "00");
        if (complete) complete.hidden = false;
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

  function drawNight(ctx, width, height) {
    const gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, "#080912");
    gradient.addColorStop(0.45, "#17112b");
    gradient.addColorStop(1, "#111936");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  function animateGate() {
    const canvas = $("#gateCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let drops = [];
    let stars = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = rect.width;
      height = rect.height;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drops = Array.from({ length: 86 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        speed: 1.2 + Math.random() * 2.8,
        length: 12 + Math.random() * 28,
        alpha: 0.1 + Math.random() * 0.24,
        heart: Math.random() > 0.72
      }));
      stars = Array.from({ length: 90 }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.8 + Math.random() * 2,
        phase: Math.random() * Math.PI * 2
      }));
    }

    function frame(time) {
      drawNight(ctx, width, height);
      stars.forEach((star) => {
        ctx.globalAlpha = 0.28 + Math.sin(time * 0.0015 + star.phase) * 0.18;
        ctx.fillStyle = "#fffdf8";
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      });
      drops.forEach((drop) => {
        if (drop.heart) {
          drawHeart(ctx, drop.x, drop.y, 5.5, "#fffdf8", drop.alpha + 0.16);
        } else {
          ctx.globalAlpha = drop.alpha;
          ctx.strokeStyle = "#fffdf8";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - 4, drop.y + drop.length);
          ctx.stroke();
        }
        drop.x -= 0.18;
        drop.y += drop.speed;
        if (drop.y > height + 40) {
          drop.y = -40;
          drop.x = Math.random() * width;
        }
      });
      ctx.globalAlpha = 1;
      drawHeart(ctx, width * 0.78, height * 0.32, 32, "#c68fff", 0.58);
      drawHeart(ctx, width * 0.88, height * 0.58, 24, "#d7b75f", 0.54);
      requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    requestAnimationFrame(frame);
  }

  initGateCountdown();
  initGate();
  animateGate();
})();
