/* =========================================================
   JB RADIO — FULL-CARD COZY STUDIO PLAYER (MOBILE PWA)
   1 Penyiar Close-Up Full-Bleed + 1 Icon Reaksi Expandable
   ========================================================= */
(function () {
  const canvas = document.getElementById("miniStudioCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const vinylDisc = document.getElementById("vinylDisc");
  const activeShowMeta = document.getElementById("activeShowMeta");
  const studioTopLiveText = document.getElementById("studioTopLiveText");
  const reactFabWrap = document.getElementById("reactFabWrap");
  const reactFabToggle = document.getElementById("reactFabToggle");
  const reactionBtns = document.querySelectorAll(".studio-react-btn");

  let W = 340;
  let H = 440;
  let time = 0;
  let lastTs = performance.now();

  const particles = [];
  let hostName = "JB RADIO";
  let hostBubble = "Halo Sobat Belajar! 🎧";
  let hostBubbleTimer = 5.0;
  let hostWaveTimer = 0;
  let lastPlaying = false;

  function resize() {
    const parent = canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(260, Math.floor(rect.width));
    H = Math.max(380, Math.floor(rect.height));
    canvas.width = Math.floor(W * dpr);
    canvas.height = Math.floor(H * dpr);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  function isPlayingNow() {
    return !!(vinylDisc && vinylDisc.classList.contains("spinning"));
  }

  function extractHostName() {
    if (!activeShowMeta) return "JB RADIO";
    const txt = activeShowMeta.textContent || "";
    const m = txt.match(/Penyiar:\s*([^·]+)/i);
    if (m && m[1]) {
      const clean = m[1].trim();
      if (clean && !clean.toLowerCase().includes("belum ditentukan")) {
        return clean.length > 20 ? clean.split(" ").slice(0, 2).join(" ") : clean;
      }
    }
    return "JB RADIO";
  }

  function getTimeMood() {
    const h = new Date().getHours();
    if (h >= 6 && h < 15) return { skyA: "#38bdf8", skyB: "#bae6fd", isNight: false, isClosed: false };
    if (h >= 15 && h < 18) return { skyA: "#f97316", skyB: "#fde047", isNight: false, isClosed: false };
    return { skyA: "#0f172a", skyB: "#1e293b", isNight: true, isClosed: h >= 0 && h < 6 };
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // =========================================================
  // 1-ICON EXPANDABLE REACTION FAB & CANVAS TAP
  // =========================================================
  const REPLIES = {
    "❤️": ["Makasih love-nya! ❤️", "Love buat Sobat Belajar! ❤️"],
    "👏": ["Makasih tepuk tangannya! 👏", "Semangat terus ya! 👏"],
    "🔥": ["Makin seru siarannya! 🔥", "On fire bareng JB Radio! 🔥"],
    "🎵": ["Enak banget lagunya! 🎵", "Yuk request lagu favoritmu! 🎵"],
  };

  function spawnReaction(emoji, reply) {
    for (let i = 0; i < 5; i++) {
      particles.push({
        x: W * (0.24 + Math.random() * 0.52),
        y: H * 0.62,
        vx: (Math.random() - 0.5) * 34,
        vy: -44 - Math.random() * 34,
        alpha: 1,
        symbol: emoji,
        size: 16 + Math.random() * 6,
      });
    }
    hostBubble = reply;
    hostBubbleTimer = 4.2;
    hostWaveTimer = 2.4;
  }

  if (reactFabToggle && reactFabWrap) {
    reactFabToggle.addEventListener("click", (e) => {
      e.stopPropagation();
      reactFabWrap.classList.toggle("open");
    });
    document.addEventListener("click", (e) => {
      if (!reactFabWrap.contains(e.target)) {
        reactFabWrap.classList.remove("open");
      }
    });
  }

  reactionBtns.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const emoji = btn.dataset.emoji || "❤️";
      const list = REPLIES[emoji] || ["Terima kasih Sobat Belajar!"];
      spawnReaction(emoji, list[Math.floor(Math.random() * list.length)]);
      if (reactFabToggle) reactFabToggle.textContent = emoji;
      btn.classList.remove("pop");
      void btn.offsetWidth;
      btn.classList.add("pop");
      setTimeout(() => reactFabWrap?.classList.remove("open"), 240);
    });
  });

  canvas.addEventListener("click", () => {
    reactFabWrap?.classList.remove("open");
    const playing = isPlayingNow();
    spawnReaction(
      playing ? "🎵" : "👋",
      playing ? "Asik! Lagi dengerin live ya! 🎧" : "Ketuk Play di bawah ya! 🎙️"
    );
  });

  // =========================================================
  // RENDER FULL-BLEED COZY STUDIO SCENE (1 ANNOUNCER CLOSE-UP)
  // =========================================================
  function drawScene(playing) {
    const mood = getTimeMood();
    const closed = mood.isClosed && !playing;
    if (studioTopLiveText) studioTopLiveText.textContent = closed ? "OFF AIR" : "ON AIR";

    const cx = Math.floor(W / 2);
    // Desk sits cleanly above the floating bottom info bar (~116px high)
    const deskY = H - 182;

    // 1. Rich Studio Wall Background (Full Card)
    const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
    wallGrad.addColorStop(0, "#031e18");
    wallGrad.addColorStop(0.55, "#063026");
    wallGrad.addColorStop(1, "#021410");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle ceiling ambient light cone
    if (!closed) {
      const cone = ctx.createRadialGradient(cx, 54, 10, cx, deskY, W * 0.72);
      cone.addColorStop(0, playing ? "rgba(52, 211, 153, 0.24)" : "rgba(52, 211, 153, 0.13)");
      cone.addColorStop(0.55, "rgba(250, 204, 21, 0.06)");
      cone.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = cone;
      ctx.fillRect(0, 0, W, H);
    }

    // Left Acoustic Foam Panels
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    for (let i = 0; i < 3; i++) {
      roundRect(14 + i * 24, 72, 18, 86, 4);
      ctx.fill();
      ctx.strokeStyle = "rgba(52, 211, 153, 0.14)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Right Studio Window (Live Sky: Pagi / Sore / Malam)
    const winW = 72;
    const winH = 56;
    const winX = W - winW - 14;
    const winY = 74;
    const skyG = ctx.createLinearGradient(winX, winY, winX, winY + winH);
    skyG.addColorStop(0, mood.skyA);
    skyG.addColorStop(1, mood.skyB);
    ctx.fillStyle = skyG;
    roundRect(winX, winY, winW, winH, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.4)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    if (mood.isNight) {
      ctx.fillStyle = "#fde68a";
      [[14, 14], [34, 22], [54, 12], [44, 38], [22, 42]].forEach(([ox, oy]) => {
        ctx.fillRect(winX + ox, winY + oy, 2.2, 2.2);
      });
    } else {
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(winX + 50, winY + 18, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = "rgba(15, 23, 42, 0.48)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();

    // Small cozy potted plant on left corner
    const plX = 24;
    const plY = deskY + 24;
    ctx.fillStyle = "#92400e";
    roundRect(plX - 10, plY - 12, 20, 14, 3);
    ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.beginPath(); ctx.arc(plX - 5, plY - 16, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#22c55e";
    ctx.beginPath(); ctx.arc(plX + 5, plY - 18, 8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(plX, plY - 24, 9, 0, Math.PI * 2); ctx.fill();

    // 2. Center Glowing Neon Sign: JB RADIO — GENERASI CERDAS MASA DEPAN
    const signW = Math.min(186, W - 130);
    const signH = 44;
    const signX = cx - signW / 2;
    const signY = 58;
    ctx.save();
    if (!closed) {
      ctx.shadowColor = "rgba(52, 211, 153, 0.55)";
      ctx.shadowBlur = playing ? 18 : 10;
    }
    ctx.fillStyle = "#041612";
    roundRect(signX, signY, signW, signH, 9);
    ctx.fill();
    ctx.strokeStyle = closed ? "#334155" : (playing ? "#34d399" : "rgba(212, 175, 55, 0.55)");
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 14px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = closed ? "#475569" : (playing ? "#34d399" : "#facc15");
    ctx.fillText("JB RADIO", cx, signY + 16);
    ctx.font = "700 8px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = closed ? "#334155" : "#fde68a";
    ctx.fillText("GENERASI CERDAS MASA DEPAN", cx, signY + 32);

    // Studio Wall Wood Wainscoting / Floor Line
    ctx.fillStyle = "#072019";
    ctx.fillRect(0, deskY + 26, W, H - (deskY + 26));
    ctx.strokeStyle = "rgba(212, 175, 55, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, deskY + 26);
    ctx.lineTo(W, deskY + 26);
    ctx.stroke();

    // 3. PIXEL-ART ANNOUNCER CHARACTER (1 Person, Big & Clear!)
    drawAnnouncer(cx, deskY + 2, playing, closed);

    // 4. BROADCAST CONSOLE DESK (Mixer Left + 2 Monitors Right + Center Mic + Waveform!)
    const deskW = Math.min(316, W - 24);
    const deskX = cx - deskW / 2;

    // Desk body
    ctx.fillStyle = "#102822";
    roundRect(deskX, deskY, deskW, 56, 12);
    ctx.fill();
    ctx.strokeStyle = playing ? "rgba(52, 211, 153, 0.6)" : "rgba(212, 175, 55, 0.35)";
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Desk top edge highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(deskX + 8, deskY + 2, deskW - 16, 6);

    // AUDIO MIXER (Left side of desk)
    const mixX = deskX + 14;
    const mixY = deskY - 14;
    ctx.fillStyle = "#0f172a";
    roundRect(mixX, mixY, 68, 20, 5);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (let b = 0; b < 7; b++) {
      const hVal = playing ? 4 + Math.abs(Math.sin(time * 9.5 + b * 1.1)) * 12 : 2.5;
      ctx.fillStyle = b > 5 ? "#f59e0b" : "#34d399";
      ctx.fillRect(mixX + 7 + b * 8.2, mixY + 17 - hVal, 5, hVal);
    }

    // 2 MONITORS (Right side of desk)
    [deskX + deskW - 92, deskX + deskW - 50].forEach((mx, idx) => {
      ctx.fillStyle = "#1e293b";
      roundRect(mx, deskY - 28, 36, 25, 4);
      ctx.fill();
      ctx.fillStyle = idx === 0
        ? (playing ? "rgba(52, 211, 153, 0.82)" : "rgba(56, 189, 248, 0.35)")
        : (playing ? "rgba(250, 204, 21, 0.68)" : "rgba(148, 163, 184, 0.25)");
      ctx.fillRect(mx + 3.5, deskY - 24.5, 29, 18);
      ctx.fillStyle = "#475569";
      ctx.fillRect(mx + 14, deskY - 3, 8, 5);
    });

    // BROADCAST MICROPHONE (Center)
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx - 24, deskY);
    ctx.lineTo(cx - 16, deskY - 30);
    ctx.lineTo(cx - 2, deskY - 25);
    ctx.stroke();
    ctx.fillStyle = playing ? "#34d399" : "#64748b";
    ctx.beginPath();
    ctx.arc(cx, deskY - 25, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = playing ? "#a7f3d0" : "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Live Audio Waveform Strip across the front panel of the desk
    const waveY = deskY + 30;
    const bars = 24;
    const gap = (deskW - 32) / bars;
    for (let i = 0; i < bars; i++) {
      const amp = playing
        ? 6 + Math.abs(Math.sin(time * 8.5 + i * 0.62)) * 20
        : 3 + Math.abs(Math.sin(time * 2 + i * 0.45)) * 3.5;
      ctx.fillStyle = playing
        ? (i % 3 === 0 ? "#facc15" : "#34d399")
        : "rgba(212, 175, 55, 0.28)";
      roundRect(deskX + 16 + i * gap, waveY - amp / 2, Math.max(3, gap - 3.5), amp, 2);
      ctx.fill();
    }

    // Dark lights-out dimming if closed late at night
    if (closed) {
      ctx.fillStyle = "rgba(2, 8, 16, 0.5)";
      ctx.fillRect(0, 0, W, H);
    }

    // 5. Floating Emoji Reactions & Music Notes
    particles.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.font = `700 ${Math.round(p.size)}px 'Plus Jakarta Sans', sans-serif`;
      if (p.color) ctx.fillStyle = p.color;
      ctx.textAlign = "center";
      ctx.fillText(p.symbol, p.x, p.y);
      ctx.restore();
    });
  }

  function drawAnnouncer(cx, baseY, playing, closed) {
    if (closed) {
      // Cute midnight Pocong hopping across closed studio!
      const gx = cx + Math.sin(time * 1.1) * 58;
      const gy = baseY - 28 - Math.abs(Math.sin(time * 4.8)) * 12;
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = "#f8fafc";
      roundRect(gx - 10, gy - 26, 20, 34, 7);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(gx - 3, gy - 33, 6, 7);
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(gx - 5, gy - 18, 3, 3.2);
      ctx.fillRect(gx + 2, gy - 18, 3, 3.2);
      ctx.fillStyle = "#f472b6";
      ctx.fillRect(gx - 7.5, gy - 14, 2.8, 2);
      ctx.fillRect(gx + 4.8, gy - 14, 2.8, 2);
      ctx.restore();
      return;
    }

    const h = hashStr(hostName);
    const shirts = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4"];
    const shirtCol = shirts[h % shirts.length];

    const bob = playing ? Math.sin(time * 7.5) * 2.8 : Math.sin(time * 2.2) * 1.1;
    const py = Math.round(baseY - bob);

    // Broadcast Chair Backrest
    ctx.fillStyle = "#0f172a";
    roundRect(cx - 24, py - 50, 48, 48, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.4)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Torso
    ctx.fillStyle = shirtCol;
    roundRect(cx - 17, py - 34, 34, 34, 7);
    ctx.fill();

    // Waving hand on listener reaction!
    if (hostWaveTimer > 0) {
      const wave = Math.sin(time * 16) * 6;
      ctx.fillStyle = shirtCol;
      roundRect(cx + 17, py - 40 + wave * 0.4, 8, 20, 4);
      ctx.fill();
      ctx.fillStyle = "#f1c27d";
      roundRect(cx + 17, py - 46 + wave * 0.4, 8, 7, 3);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = "#f1c27d";
    roundRect(cx - 14, py - 60, 28, 27, 7);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#1e1b18";
    roundRect(cx - 15, py - 64, 30, 11, 5);
    ctx.fill();

    // Gold Studio Headphones
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(cx, py - 50, 17, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    roundRect(cx - 19, py - 52, 6, 14, 3);
    ctx.fill();
    roundRect(cx + 13, py - 52, 6, 14, 3);
    ctx.fill();

    // Eyes & Talking Mouth
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(cx - 7, py - 48, 3.6, 4);
    ctx.fillRect(cx + 3.5, py - 48, 3.6, 4);
    if (playing) {
      const mh = Math.sin(time * 12) > 0 ? 4.5 : 2;
      ctx.fillStyle = "#991b1b";
      ctx.fillRect(cx - 3.5, py - 40, 7, mh);
    } else {
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(cx - 3.5, py - 39, 7, 2);
    }

    // Nametag pill
    const tagY = py - 76;
    ctx.font = "700 10px 'Plus Jakarta Sans', sans-serif";
    const tw = ctx.measureText(hostName).width + 16;
    ctx.fillStyle = "rgba(2, 44, 34, 0.92)";
    roundRect(cx - tw / 2, tagY - 9, tw, 18, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.7)";
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = "#a7f3d0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hostName, cx, tagY + 0.5);

    // Speech Bubble
    if (hostBubble && hostBubbleTimer > 0) {
      ctx.font = "600 10.5px 'Plus Jakarta Sans', sans-serif";
      const bw = Math.min(W - 28, ctx.measureText(hostBubble).width + 18);
      const bh = 24;
      const bx = Math.max(14, Math.min(W - bw - 14, cx - bw / 2));
      const by = Math.max(108, tagY - 34);

      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.fillStyle = "#064e3b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hostBubble, bx + bw / 2, by + bh / 2 + 0.5);
    }
  }

  let noteTimer = 0;
  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    time += dt;

    hostName = extractHostName();
    const playing = isPlayingNow();
    if (playing && !lastPlaying) {
      hostBubble = "🔴 Live bareng kamu! 🎧";
      hostBubbleTimer = 4.5;
      hostWaveTimer = 2.0;
    }
    lastPlaying = playing;

    if (hostBubbleTimer > 0) hostBubbleTimer -= dt;
    if (hostWaveTimer > 0) hostWaveTimer -= dt;

    if (playing) {
      noteTimer += dt;
      if (noteTimer > 0.85) {
        noteTimer = 0;
        particles.push({
          x: W * 0.5 + (Math.random() - 0.5) * 44,
          y: H - 205,
          vx: (Math.random() - 0.5) * 20,
          vy: -26 - Math.random() * 18,
          alpha: 0.95,
          symbol: Math.random() > 0.5 ? "♪" : "♫",
          size: 14,
          color: Math.random() > 0.5 ? "#34d399" : "#facc15",
        });
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha -= dt * 0.72;
      if (p.alpha <= 0) particles.splice(i, 1);
    }

    drawScene(playing);
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
