/* =========================================================
   JB RADIO — INTERACTIVE MINI VIRTUAL STUDIO (MOBILE PWA)
   Animasi Studio Pixel-Art + Reaksi Interaktif Pendengar
   ========================================================= */
(function () {
  const canvas = document.getElementById("miniStudioCanvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  const vinylDisc = document.getElementById("vinylDisc");
  const activeShowMeta = document.getElementById("activeShowMeta");
  const reactionBtns = document.querySelectorAll(".studio-react-btn");

  let W = 320;
  let H = 172;
  let time = 0;
  let lastTs = performance.now();

  const particles = [];
  let hostBubble = "Halo Sobat Belajar! 🎧";
  let hostBubbleTimer = 5.5;
  let hostWaveTimer = 0;
  let hostName = "JB RADIO";
  let lastPlaying = false;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.max(240, Math.floor(rect.width));
    H = 172;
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
        return clean.length > 18 ? clean.split(" ").slice(0, 2).join(" ") : clean;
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

  function hashName(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function spawnReaction(emoji, reply) {
    const count = 4;
    for (let i = 0; i < count; i++) {
      particles.push({
        x: W * (0.28 + Math.random() * 0.44),
        y: H - 22,
        vx: (Math.random() - 0.5) * 32,
        vy: -42 - Math.random() * 34,
        alpha: 1,
        symbol: emoji,
        size: 14 + Math.random() * 5,
      });
    }
    hostBubble = reply;
    hostBubbleTimer = 4.2;
    hostWaveTimer = 2.4;
  }

  function spawnMusicNote() {
    const notes = ["♪", "♫", "✦"];
    particles.push({
      x: W * 0.5 + (Math.random() - 0.5) * 36,
      y: H * 0.54,
      vx: (Math.random() - 0.5) * 20,
      vy: -24 - Math.random() * 18,
      alpha: 0.95,
      symbol: notes[Math.floor(Math.random() * notes.length)],
      size: 13,
      color: Math.random() > 0.5 ? "#34d399" : "#facc15",
    });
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

  // Wire reaction buttons
  const REACTION_REPLIES = {
    "❤️": ["Terima kasih love-nya! ❤️", "Makasih Sobat Belajar! ❤️"],
    "👏": ["Makasih tepuk tangannya! 👏", "Semangat terus ya! 👏"],
    "🔥": ["Makin seru siarannya! 🔥", "On fire bareng JB Radio! 🔥"],
    "🎵": ["Enak banget lagunya! 🎵", "Yuk request lagu favoritmu! 🎵"],
  };

  reactionBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const emoji = btn.dataset.emoji || "❤️";
      const list = REACTION_REPLIES[emoji] || ["Terima kasih Sobat Belajar!"];
      const msg = list[Math.floor(Math.random() * list.length)];
      spawnReaction(emoji, msg);

      // Tactile pop animation on button
      btn.classList.remove("pop");
      void btn.offsetWidth;
      btn.classList.add("pop");
    });
  });

  // Tap on mini studio canvas gives a friendly reaction wave!
  canvas.addEventListener("click", () => {
    const playing = isPlayingNow();
    spawnReaction(
      playing ? "🎵" : "👋",
      playing ? "Asik! Lagi dengerin live ya! 🎧" : "Ketuk Play untuk dengerin live! 🎙️"
    );
  });

  // =========================================================
  // RENDER COZY PIXEL-ART FRONT-VIEW STUDIO STAGE
  // =========================================================
  function drawScene(playing) {
    const mood = getTimeMood();
    const cx = Math.floor(W / 2);

    // 1. Cozy Studio Wall Background
    const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
    wallGrad.addColorStop(0, "#04231c");
    wallGrad.addColorStop(0.7, "#072f25");
    wallGrad.addColorStop(1, "#031813");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, H);

    // Acoustic wall panels (left & right)
    ctx.fillStyle = "rgba(15, 23, 42, 0.42)";
    for (let i = 0; i < 3; i++) {
      roundRect(12 + i * 24, 24, 18, 56, 3);
      ctx.fill();
    }

    // Window on right wall showing live sky (Pagi / Sore / Malam)
    const winX = W - 78;
    const winY = 22;
    const winW = 62;
    const winH = 44;
    const skyGrad = ctx.createLinearGradient(winX, winY, winX, winY + winH);
    skyGrad.addColorStop(0, mood.skyA);
    skyGrad.addColorStop(1, mood.skyB);
    ctx.fillStyle = skyGrad;
    roundRect(winX, winY, winW, winH, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(212, 175, 55, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (mood.isNight) {
      ctx.fillStyle = "#fde68a";
      [[12, 10], [28, 16], [46, 9], [38, 28]].forEach(([ox, oy]) => {
        ctx.fillRect(winX + ox, winY + oy, 2, 2);
      });
    } else {
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.arc(winX + 44, winY + 14, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Window crossbars
    ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(winX + winW / 2, winY);
    ctx.lineTo(winX + winW / 2, winY + winH);
    ctx.moveTo(winX, winY + winH / 2);
    ctx.lineTo(winX + winW, winY + winH / 2);
    ctx.stroke();

    // 2. Glowing "JB RADIO" Neon Backdrop Sign (center wall)
    const signW = Math.min(138, W - 155);
    const signX = cx - signW / 2;
    const signY = 14;
    ctx.save();
    if (playing) {
      ctx.shadowColor = "rgba(52, 211, 153, 0.55)";
      ctx.shadowBlur = 14;
    }
    ctx.fillStyle = "#041612";
    roundRect(signX, signY, signW, 34, 7);
    ctx.fill();
    ctx.strokeStyle = playing ? "#34d399" : "rgba(212, 175, 55, 0.45)";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 11px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = playing ? "#34d399" : "#facc15";
    ctx.fillText("JB RADIO", cx, signY + 12);
    ctx.font = "600 7.5px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = "#fde68a";
    ctx.fillText("GENERASI CERDAS MASA DEPAN", cx, signY + 25);

    // Mini Red ON AIR indicator lamp (top left of sign)
    const lampX = signX - 24;
    const lampY = signY + 11;
    ctx.save();
    if (playing) {
      ctx.shadowColor = "#ef4444";
      ctx.shadowBlur = 10 + Math.sin(time * 6) * 3;
    }
    ctx.fillStyle = playing ? "#ef4444" : "#334155";
    roundRect(lampX - 18, lampY - 7, 36, 14, 4);
    ctx.fill();
    ctx.restore();
    ctx.font = "800 7px 'Plus Jakarta Sans', sans-serif";
    ctx.fillStyle = playing ? "#ffffff" : "#94a3b8";
    ctx.fillText("ON AIR", lampX, lampY + 0.5);

    // Soft studio spotlight when playing
    if (playing) {
      const spot = ctx.createRadialGradient(cx, H * 0.65, 8, cx, H * 0.65, 115);
      spot.addColorStop(0, "rgba(52, 211, 153, 0.22)");
      spot.addColorStop(0.6, "rgba(250, 204, 21, 0.08)");
      spot.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, W, H);
    }

    // 3. Studio Floor
    ctx.fillStyle = "#0b241d";
    ctx.fillRect(0, H - 46, W, 46);
    ctx.strokeStyle = "rgba(212, 175, 55, 0.22)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, H - 46);
    ctx.lineTo(W, H - 46);
    ctx.stroke();

    // 4. PIXEL-ART ANNOUNCER CHARACTER (Behind Broadcast Desk!)
    drawAnnouncer(cx, H - 54, playing, mood.isClosed);

    // 5. BROADCAST DESK (Mixer on Left + 2 Monitors + Broadcast Mic!)
    const deskW = Math.min(244, W - 36);
    const deskX = cx - deskW / 2;
    const deskY = H - 56;

    // Desk body
    ctx.fillStyle = "#132a24";
    roundRect(deskX, deskY, deskW, 40, 8);
    ctx.fill();
    ctx.strokeStyle = playing ? "rgba(52, 211, 153, 0.55)" : "rgba(212, 175, 55, 0.32)";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Top bevel highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
    ctx.fillRect(deskX + 4, deskY + 2, deskW - 8, 5);

    // AUDIO MIXER (Left side of desk)
    const mixX = deskX + 12;
    const mixY = deskY - 10;
    ctx.fillStyle = "#0f172a";
    roundRect(mixX, mixY, 54, 16, 4);
    ctx.fill();
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Animated VU meter bars on mixer!
    for (let b = 0; b < 6; b++) {
      const hVal = playing ? 3 + Math.abs(Math.sin(time * 9 + b * 1.1)) * 9 : 2;
      ctx.fillStyle = b > 4 ? "#f59e0b" : "#34d399";
      ctx.fillRect(mixX + 6 + b * 7.5, mixY + 13 - hVal, 4.5, hVal);
    }

    // 2 MONITORS (Right side of desk)
    [deskX + deskW - 76, deskX + deskW - 42].forEach((mx, idx) => {
      ctx.fillStyle = "#1e293b";
      roundRect(mx, deskY - 22, 30, 20, 3);
      ctx.fill();
      ctx.fillStyle = idx === 0
        ? (playing ? "rgba(52, 211, 153, 0.78)" : "rgba(56, 189, 248, 0.35)")
        : (playing ? "rgba(250, 204, 21, 0.65)" : "rgba(148, 163, 184, 0.25)");
      ctx.fillRect(mx + 3, deskY - 19, 24, 14);
      // Monitor stand
      ctx.fillStyle = "#475569";
      ctx.fillRect(mx + 12, deskY - 2, 6, 4);
    });

    // BROADCAST MICROPHONE (Center in front of announcer)
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, deskY);
    ctx.lineTo(cx - 12, deskY - 22);
    ctx.lineTo(cx - 2, deskY - 18);
    ctx.stroke();
    ctx.fillStyle = playing ? "#34d399" : "#64748b";
    ctx.beginPath();
    ctx.arc(cx, deskY - 18, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Animated audio waveform strip across the front of the desk!
    const waveY = deskY + 21;
    const bars = 20;
    const barGap = (deskW - 28) / bars;
    for (let i = 0; i < bars; i++) {
      const amp = playing
        ? 4 + Math.abs(Math.sin(time * 8.5 + i * 0.65)) * 12
        : 2.5 + Math.abs(Math.sin(time * 2 + i * 0.4)) * 2.5;
      ctx.fillStyle = playing
        ? (i % 3 === 0 ? "#facc15" : "#34d399")
        : "rgba(212, 175, 55, 0.3)";
      roundRect(deskX + 14 + i * barGap, waveY - amp / 2, Math.max(2.5, barGap - 3), amp, 2);
      ctx.fill();
    }

    // 6. Floating Reactions & Music Notes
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

  function drawAnnouncer(cx, baseY, playing, isClosed) {
    const h = hashName(hostName);
    const shirts = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4"];
    const shirtCol = shirts[h % shirts.length];

    const bob = playing ? Math.sin(time * 7.5) * 2.2 : Math.sin(time * 2.2) * 0.9;
    const py = Math.round(baseY - bob);

    // If closed late night and NOT playing, show cute sleepy studio / mini ghost peek!
    if (isClosed && !playing) {
      const gx = cx + Math.sin(time * 1.4) * 32;
      const gy = baseY - 22 - Math.abs(Math.sin(time * 4.5)) * 8;
      ctx.save();
      ctx.globalAlpha = 0.82;
      ctx.fillStyle = "#f8fafc";
      roundRect(gx - 8, gy - 16, 16, 24, 6);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(gx - 4, gy - 10, 2.5, 2.5);
      ctx.fillRect(gx + 2, gy - 10, 2.5, 2.5);
      ctx.fillStyle = "#f472b6";
      ctx.fillRect(gx - 6, gy - 7, 2, 1.5);
      ctx.fillRect(gx + 4, gy - 7, 2, 1.5);
      ctx.restore();
      return;
    }

    // Chair backrest behind host
    ctx.fillStyle = "#0f172a";
    roundRect(cx - 16, py - 34, 32, 32, 7);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.35)";
    ctx.lineWidth = 1;
    ctx.stroke();

    // Torso
    ctx.fillStyle = shirtCol;
    roundRect(cx - 12, py - 24, 24, 24, 5);
    ctx.fill();

    // Waving arm when listener reacts!
    if (hostWaveTimer > 0) {
      const wave = Math.sin(time * 16) * 5;
      ctx.fillStyle = shirtCol;
      ctx.fillRect(cx + 12, py - 28 + wave * 0.4, 6, 14);
      ctx.fillStyle = "#f1c27d";
      ctx.fillRect(cx + 12, py - 32 + wave * 0.4, 6, 5);
    }

    // Head
    ctx.fillStyle = "#f1c27d";
    roundRect(cx - 10, py - 42, 20, 19, 5);
    ctx.fill();

    // Hair
    ctx.fillStyle = "#1e1b18";
    roundRect(cx - 11, py - 45, 22, 8, 4);
    ctx.fill();

    // Studio Headphones (Gold & Emerald!)
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, py - 35, 12.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    roundRect(cx - 14, py - 36, 4.5, 10, 2);
    ctx.fill();
    roundRect(cx + 9.5, py - 36, 4.5, 10, 2);
    ctx.fill();

    // Eyes & Talking Mouth
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(cx - 5, py - 34, 2.8, 3);
    ctx.fillRect(cx + 2.5, py - 34, 2.8, 3);
    if (playing) {
      const mouthH = Math.sin(time * 12) > 0 ? 3.2 : 1.5;
      ctx.fillStyle = "#991b1b";
      ctx.fillRect(cx - 2.5, py - 28, 5, mouthH);
    } else {
      ctx.fillStyle = "#7c2d12";
      ctx.fillRect(cx - 2.5, py - 27.5, 5, 1.5);
    }

    // Nametag pill above announcer
    const tagY = py - 54;
    ctx.font = "700 8.5px 'Plus Jakarta Sans', sans-serif";
    const tw = ctx.measureText(hostName).width + 12;
    ctx.fillStyle = "rgba(2, 44, 34, 0.9)";
    roundRect(cx - tw / 2, tagY - 7, tw, 14, 5);
    ctx.fill();
    ctx.strokeStyle = "rgba(52, 211, 153, 0.65)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "#a7f3d0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hostName, cx, tagY + 0.5);

    // Speech Bubble
    if (hostBubble && hostBubbleTimer > 0) {
      ctx.font = "600 9.5px 'Plus Jakarta Sans', sans-serif";
      const bw = Math.min(W - 24, ctx.measureText(hostBubble).width + 16);
      const bh = 20;
      const bx = Math.max(10, Math.min(W - bw - 10, cx - bw / 2));
      const by = Math.max(6, tagY - 29);

      ctx.fillStyle = "rgba(255, 255, 255, 0.96)";
      roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.fillStyle = "#064e3b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(hostBubble, bx + bw / 2, by + bh / 2 + 0.5);
    }
  }

  // =========================================================
  // MAIN ANIMATION LOOP
  // =========================================================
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
        spawnMusicNote();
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
