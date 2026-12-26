/* =========================================================
   JB RADIO — FULL-BLEED ISOMETRIC MINI VIRTUAL STUDIO (MOBILE)
   Versi Mini dari Monitor TV: Ruang Siaran + Kursi Tunggu
   Sesi Berikutnya + Ruang Kontrol + 1 Icon Reaksi Expandable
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
  let H = 460;
  let TILE_W = 34;
  let TILE_H = 17;
  let ORIGIN_X = 170;
  let ORIGIN_Y = 120;

  let time = 0;
  let lastTs = performance.now();

  const particles = [];
  let hostName = "JB RADIO";
  let nextHostName = "Sesi Berikutnya";
  let nextShowLabel = "";
  let hostBubble = "Halo Sobat Belajar! 🎧";
  let hostBubbleTimer = 5.0;
  let hostWaveTimer = 0;
  let standbyBubble = "";
  let standbyBubbleTimer = 0;
  let standbyCycleTimer = 9;
  let lastPlaying = false;
  let isStudioClosed = false;

  // =========================================================
  // 1. RESPONSIVE ISOMETRIC PROJECTION (FIT PORTRAIT CARD)
  // =========================================================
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

    // Compact 9.8 x 7.4 isometric grid tailored cleanly for mobile portrait card
    const scaleByW = (W - 14) / 9.2;
    const scaleByH = (H - 150) / 7.8;
    TILE_W = Math.max(26, Math.min(46, Math.floor(Math.min(scaleByW, scaleByH))));
    TILE_H = Math.floor(TILE_W / 2);

    ORIGIN_X = Math.floor(W * 0.45);
    ORIGIN_Y = Math.floor(H * 0.42 - (6.8 * TILE_H * 0.5) + 14);
  }
  window.addEventListener("resize", resize);
  resize();

  function iso(gx, gy, gz = 0) {
    return {
      x: ORIGIN_X + (gx - gy) * (TILE_W / 2),
      y: ORIGIN_Y + (gx + gy) * (TILE_H / 2) - gz * TILE_H,
    };
  }

  function isPlayingNow() {
    return !!(vinylDisc && vinylDisc.classList.contains("spinning"));
  }

  function extractHostNameFromDOM() {
    if (!activeShowMeta) return "JB RADIO";
    const txt = activeShowMeta.textContent || "";
    const m = txt.match(/Penyiar:\s*([^·]+)/i);
    if (m && m[1]) {
      const clean = m[1].trim();
      if (clean && !clean.toLowerCase().includes("belum ditentukan")) {
        return clean.length > 15 ? clean.split(" ").slice(0, 2).join(" ") : clean;
      }
    }
    return "JB RADIO";
  }

  function getTimeMood() {
    const h = new Date().getHours();
    if (h >= 6 && h < 15) {
      return {
        bgA: "#071a16", bgB: "#0c2721",
        skyA: "#38bdf8", skyB: "#bae6fd",
        studioFloorA: "#6b4f3a", studioFloorB: "#5e4431",
        ctrlFloorA: "#364557", ctrlFloorB: "#2e3b4b",
        wallTop: "#475569", wallL: "#2b394a", wallR: "#1f2a38",
        isNight: false,
      };
    }
    if (h >= 15 && h < 18) {
      return {
        bgA: "#111224", bgB: "#1f182c",
        skyA: "#f97316", skyB: "#fde047",
        studioFloorA: "#6e4934", studioFloorB: "#5f3e2c",
        ctrlFloorA: "#3e374b", ctrlFloorB: "#342e40",
        wallTop: "#524663", wallL: "#352e42", wallR: "#272133",
        isNight: false,
      };
    }
    return {
      bgA: "#040c14", bgB: "#091822",
      skyA: "#0f172a", skyB: "#1e293b",
      studioFloorA: "#543c2c", studioFloorB: "#493325",
      ctrlFloorA: "#263142", ctrlFloorB: "#1f2837",
      wallTop: "#36435c", wallL: "#222d3f", wallR: "#17202e",
      isNight: true,
    };
  }

  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  const SHIRTS = ["#10b981", "#3b82f6", "#f59e0b", "#ec4899", "#8b5cf6", "#06b6d4"];
  const HAIRS = ["#1e1b18", "#3f2a1d", "#27272a", "#4a2511"];
  const SKINS = ["#f1c27d", "#ffdbac", "#e0ac69"];

  function styleFor(name) {
    const h = hashStr(name || "JB");
    return {
      shirt: SHIRTS[h % SHIRTS.length],
      hair: HAIRS[(h >> 3) % HAIRS.length],
      skin: SKINS[(h >> 6) % SKINS.length],
    };
  }

  // =========================================================
  // 2. FETCH LIVE SCHEDULE STATE FOR NEXT-SHIFT WAITING HOST
  // =========================================================
  function parseRange(str) {
    if (!str) return null;
    const parts = String(str).replace(/\./g, ":").split("-");
    if (parts.length !== 2) return null;
    const [sh, sm] = parts[0].trim().split(":").map(Number);
    const [eh, em] = parts[1].trim().split(":").map(Number);
    if ([sh, sm, eh, em].some(isNaN)) return null;
    return { startMin: sh * 60 + sm, endMin: eh * 60 + em, startStr: parts[0].trim() };
  }

  async function syncStudioLiveMeta() {
    try {
      const apiBase = window.location.hostname.endsWith("github.io")
        ? "https://radio-node-self.vercel.app"
        : window.location.origin;
      const res = await fetch(`${apiBase}/api/studio-live-state`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (!data.success || !Array.isArray(data.programList)) return;

      const now = new Date();
      const nowMin = now.getHours() * 60 + now.getMinutes();
      let active = null;
      let next = null;
      let minDiff = Infinity;

      data.programList.forEach((item) => {
        const r = parseRange(item.jam_tayang);
        if (!r) return;
        if (nowMin >= r.startMin && nowMin < r.endMin) {
          active = item;
        } else if (r.startMin > nowMin && r.startMin - nowMin < minDiff) {
          minDiff = r.startMin - nowMin;
          next = item;
        }
      });

      isStudioClosed = !active;
      if (studioTopLiveText) {
        studioTopLiveText.textContent = isStudioClosed ? "OFF AIR" : "ON AIR";
      }

      if (active && active.penyiar && !active.penyiar.toLowerCase().includes("belum ditentukan")) {
        const p = active.penyiar.trim();
        hostName = p.length > 15 ? p.split(" ").slice(0, 2).join(" ") : p;
      }

      if (!next && data.programList.length > 0) next = data.programList[0];
      if (next) {
        const pNext = (next.penyiar || "").trim();
        nextHostName =
          pNext && !pNext.toLowerCase().includes("belum ditentukan")
            ? pNext.length > 13
              ? pNext.split(" ")[0]
              : pNext
            : "Next Penyiar";
        nextShowLabel = next.nama_acara ? next.nama_acara.slice(0, 20) : "Sesi Berikutnya";
      }
    } catch {}
  }

  syncStudioLiveMeta();
  setInterval(syncStudioLiveMeta, 15000);

  // =========================================================
  // 3. EXPANDABLE 1-ICON REACTION FAB & CANVAS TAP
  // =========================================================
  const REPLIES = {
    "❤️": ["Makasih love-nya! ❤️", "Love buat Sobat Belajar! ❤️"],
    "👏": ["Makasih tepuk tangannya! 👏", "Semangat terus ya! 👏"],
    "🔥": ["Makin seru siarannya! 🔥", "On fire bareng JB Radio! 🔥"],
    "🎵": ["Asik banget lagunya! 🎵", "Yuk request lagu favoritmu! 🎵"],
  };

  function spawnReaction(emoji, reply) {
    for (let i = 0; i < 5; i++) {
      particles.push({
        x: W * (0.28 + Math.random() * 0.44),
        y: H * 0.65,
        vx: (Math.random() - 0.5) * 34,
        vy: -44 - Math.random() * 34,
        alpha: 1,
        symbol: emoji,
        size: 14 + Math.random() * 5,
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
      setTimeout(() => reactFabWrap?.classList.remove("open"), 260);
    });
  });

  canvas.addEventListener("click", () => {
    reactFabWrap?.classList.remove("open");
    if (isStudioClosed && !isPlayingNow()) {
      spawnReaction("👻", "Studio tutup malam, buka jam 06.00!");
      return;
    }
    const playing = isPlayingNow();
    spawnReaction(
      playing ? "🎵" : "👋",
      playing ? "Asik! Lagi dengerin live ya! 🎧" : "Ketuk Play di bawah ya! 🎙️"
    );
  });

  // =========================================================
  // 4. ISOMETRIC DRAWING PRIMITIVES
  // =========================================================
  function drawPoly(pts, fill, stroke = null, lw = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.stroke();
    }
  }

  function drawIsoBox(x, y, z, dx, dy, dz, cTop, cLeft, cRight, stroke = null) {
    const p000 = iso(x, y, z);
    const p100 = iso(x + dx, y, z);
    const p110 = iso(x + dx, y + dy, z);
    const p010 = iso(x, y + dy, z);
    const p001 = iso(x, y, z + dz);
    const p101 = iso(x + dx, y, z + dz);
    const p111 = iso(x + dx, y + dy, z + dz);
    const p011 = iso(x, y + dy, z + dz);

    drawPoly([p010, p110, p111, p011], cLeft, stroke, 0.7);
    drawPoly([p100, p110, p111, p101], cRight, stroke, 0.7);
    drawPoly([p001, p101, p111, p011], cTop, stroke, 0.7);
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
  // 5. MINI ISOMETRIC STUDIO RENDERER
  //    Left (gx 0..5.4, gy 0..6.4): RUANG SIARAN + KURSI TUNGGU
  //    Right (gx 5.7..9.0, gy 0..6.4): RUANG KONTROL MINI
  // =========================================================
  function drawIsometricStudio(playing) {
    const mood = getTimeMood();
    const closed = isStudioClosed && !playing;

    // Background Gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, mood.bgA);
    bg.addColorStop(1, mood.bgB);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Base slab
    drawIsoBox(0, 0, -0.4, 9.0, 6.4, 0.4, "#1e293b", "#0b1320", "#111c2d");

    // Floor tiles
    for (let gx = 0; gx < 9; gx++) {
      for (let gy = 0; gy < 6; gy++) {
        const isStudio = gx < 5;
        const even = (gx + gy) % 2 === 0;
        const col =
          gx === 5
            ? "#202a3b"
            : isStudio
              ? even ? mood.studioFloorA : mood.studioFloorB
              : even ? mood.ctrlFloorA : mood.ctrlFloorB;
        drawPoly(
          [iso(gx, gy, 0), iso(gx + 1, gy, 0), iso(gx + 1, gy + 1, 0), iso(gx, gy + 1, 0)],
          col,
          "rgba(0,0,0,0.14)",
          0.7
        );
      }
    }

    // Acoustic studio rug
    drawPoly(
      [iso(1.2, 1.0, 0.02), iso(4.7, 1.0, 0.02), iso(4.7, 4.9, 0.02), iso(1.2, 4.9, 0.02)],
      "rgba(15, 23, 42, 0.48)",
      "rgba(16, 185, 129, 0.35)",
      1.2
    );

    // Studio Spotlight when active/playing
    if (!closed) {
      const sp = iso(3.0, 2.3, 0.03);
      const grad = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, TILE_W * 2.4);
      grad.addColorStop(0, playing ? "rgba(52, 211, 153, 0.28)" : "rgba(52, 211, 153, 0.14)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.y, TILE_W * 2.2, TILE_H * 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const WALL_H = 2.75;
    // Left wall (gx = 0)
    drawIsoBox(-0.22, 0, 0, 0.22, 6.4, WALL_H, "#364152", mood.wallL, mood.wallR);
    // Back wall Studio (gy = 0, gx 0..5.5)
    drawIsoBox(0, -0.22, 0, 5.5, 0.22, WALL_H, "#364152", mood.wallL, mood.wallR);
    // Back wall Control Room (gy = 0, gx 5.5..9.0)
    drawIsoBox(5.5, -0.22, 0, 3.5, 0.22, WALL_H, mood.wallTop, mood.wallL, mood.wallR);

    // JB RADIO — GENERASI CERDAS MASA DEPAN Neon Wall Sign
    const sPts = [iso(0.65, 0.03, 0.95), iso(4.85, 0.03, 0.95), iso(4.85, 0.03, 2.3), iso(0.65, 0.03, 2.3)];
    ctx.save();
    if (!closed) {
      ctx.shadowColor = "rgba(52, 211, 153, 0.5)";
      ctx.shadowBlur = playing ? 14 : 8;
    }
    drawPoly(sPts, "#071522", closed ? "#334155" : "#10b981", 1.8);
    ctx.restore();

    const tc = iso(2.75, 0.03, 1.8);
    ctx.save();
    ctx.translate(tc.x, tc.y);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    ctx.font = `800 ${Math.max(9, Math.floor(TILE_W * 0.3))}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillStyle = closed ? "#475569" : "#34d399";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("JB RADIO", 0, 0);
    ctx.restore();

    const sc = iso(2.75, 0.03, 1.28);
    ctx.save();
    ctx.translate(sc.x, sc.y);
    ctx.transform(1, 0.5, 0, 1, 0, 0);
    ctx.font = `700 ${Math.max(5.5, Math.floor(TILE_W * 0.125))}px 'Plus Jakarta Sans', sans-serif`;
    ctx.fillStyle = closed ? "#334155" : "#fde047";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("GENERASI CERDAS MASA DEPAN", 0, 0);
    ctx.restore();

    // Window on Control Room Back Wall (Pagi / Sore / Malam)
    const wPts = [iso(6.7, 0.02, 1.05), iso(8.5, 0.02, 1.05), iso(8.5, 0.02, 2.2), iso(6.7, 0.02, 2.2)];
    const wTop = iso(6.7, 0.02, 2.2);
    const wBot = iso(8.5, 0.02, 1.05);
    const skyG = ctx.createLinearGradient(wTop.x, wTop.y, wBot.x, wBot.y);
    skyG.addColorStop(0, mood.skyA);
    skyG.addColorStop(1, mood.skyB);
    drawPoly(wPts, skyG, "#64748b", 1.5);
    if (mood.isNight) {
      ctx.fillStyle = "#fde68a";
      [[7.2, 1.8], [7.9, 1.5], [8.2, 1.9]].forEach(([wx, wz]) => {
        const p = iso(wx, 0.02, wz);
        ctx.fillRect(p.x, p.y, 2, 2);
      });
    }

    // Depth-sorted scene objects
    const items = [];

    // Dividing Wall + Glass + ON AIR Door (gx = 5.45)
    items.push({
      depth: 5.45 + 1.1,
      draw: () => {
        // Inner Door header + ON AIR sign
        drawIsoBox(5.45, 0.2, 1.9, 0.2, 1.5, WALL_H - 1.9, "#475569", "#334155", "#1e293b");
        const on = !closed;
        const pSign = [iso(5.66, 0.35, 2.05), iso(5.66, 1.55, 2.05), iso(5.66, 1.55, 2.55), iso(5.66, 0.35, 2.55)];
        ctx.save();
        if (on) {
          ctx.shadowColor = "#ef4444";
          ctx.shadowBlur = playing ? 14 : 8;
        }
        drawPoly(pSign, on ? "#991b1b" : "#1e293b", on ? "#fca5a5" : "#475569", 1.2);
        ctx.restore();
        const c = iso(5.67, 0.95, 2.3);
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.transform(1, -0.5, 0, 1, 0, 0);
        ctx.font = `800 ${Math.max(6, Math.floor(TILE_W * 0.16))}px 'Plus Jakarta Sans', sans-serif`;
        ctx.fillStyle = on ? "#fff" : "#64748b";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("ON AIR", 0, 0);
        ctx.restore();
      },
    });
    items.push({
      depth: 5.45 + 3.6,
      draw: () => {
        // Acoustic Glass Partition
        drawIsoBox(5.45, 1.7, 0, 0.2, 3.8, 0.85, "#475569", "#334155", "#1e293b");
        drawPoly(
          [iso(5.55, 1.8, 0.85), iso(5.55, 5.4, 0.85), iso(5.55, 5.4, WALL_H - 0.3), iso(5.55, 1.8, WALL_H - 0.3)],
          "rgba(56, 189, 248, 0.14)",
          "rgba(125, 211, 252, 0.45)",
          1.2
        );
      },
    });

    // Control Room Server Rack & 2 Operator Desks
    items.push({
      depth: 6.1 + 0.4,
      draw: () => {
        drawIsoBox(5.9, 0.25, 0, 0.7, 0.55, 1.6, "#334155", "#1e293b", "#0f172a", "#475569");
        for (let r = 0; r < 4; r++) {
          const p = iso(6.15, 0.81, 0.35 + r * 0.28);
          ctx.fillStyle = Math.sin(time * (3 + r)) > 0 ? "#10b981" : "#f59e0b";
          ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 2.5);
        }
      },
    });

    // 2 Operator Desks facing front
    [6.6, 7.9].forEach((dx, idx) => {
      items.push({
        depth: dx + 3.4,
        draw: () => {
          drawIsoBox(dx - 0.45, 3.2, 0, 1.05, 0.6, 0.55, "#475569", "#334155", "#1e293b");
          drawIsoBox(dx - 0.15, 3.5, 0.55, 0.45, 0.1, 0.36, "#334155", "#0f172a", "#020617", "#38bdf8");
        },
      });
      if (!closed) {
        items.push({
          depth: dx + 2.85,
          draw: () =>
            drawMiniCharacter({
              x: dx + 0.05,
              y: 2.85,
              name: idx === 0 ? "Op. Audio" : "Produser",
              role: "staff",
              sitting: true,
              talking: false,
              style: idx === 0 ? { shirt: "#0ea5e9", hair: "#1e1b18", skin: "#f1c27d" } : { shirt: "#10b981", hair: "#3f2a1d", skin: "#ffdbac" },
            }),
        });
      }
    });

    // Broadcast Room: Main Announcer Chair + Desk (Mixer Left + 2 Monitors + Mic)
    items.push({
      depth: 2.95 + 1.25,
      draw: () => {
        drawIsoBox(2.7, 1.15, 0, 0.48, 0.48, 0.34, "#1e293b", "#0f172a", "#020617");
        drawIsoBox(2.7, 1.15, 0.34, 0.48, 0.12, 0.48, "#10b981", "#059669", "#047857");
      },
    });

    if (!closed) {
      items.push({
        depth: 2.95 + 1.45,
        draw: () =>
          drawMiniCharacter({
            x: 2.95,
            y: 1.45,
            name: hostName,
            role: "host",
            sitting: true,
            talking: playing,
            waving: hostWaveTimer > 0,
            bubble: hostBubbleTimer > 0 ? hostBubble : "",
            style: styleFor(hostName),
          }),
      });
    }

    // Main Broadcast Desk
    items.push({
      depth: 2.95 + 2.35,
      draw: () => {
        const x = 1.65, y = 1.9, dx = 2.6, dy = 0.9;
        drawIsoBox(x, y, 0, dx, dy, 0.64, "#334155", "#1e293b", "#0f172a", "rgba(16,185,129,0.35)");
        // Mixer (Left)
        drawIsoBox(x + 0.12, y + 0.12, 0.64, 0.72, 0.65, 0.12, "#1e293b", "#0f172a", "#020617", "#64748b");
        for (let ch = 0; ch < 4; ch++) {
          const led = iso(x + 0.25 + ch * 0.15, y + 0.6, 0.78);
          const lit = playing && Math.sin(time * 9 + ch * 1.4) > -0.2;
          ctx.fillStyle = lit ? (ch === 3 ? "#f59e0b" : "#10b981") : "#334155";
          ctx.fillRect(led.x - 1.5, led.y - 1.5, 3, 2.5);
        }
        // 2 Monitors
        [x + 1.05, x + 1.72].forEach((mx, i) => {
          drawIsoBox(mx, y + 0.35, 0.74, 0.55, 0.12, 0.4, "#334155", "#0f172a", "#020617", i === 0 ? "#10b981" : "#38bdf8");
        });
        // Broadcast Mic
        const b = iso(x + 1.3, y + 0.2, 0.66);
        const h = iso(x + 1.3, y - 0.1, 0.98);
        ctx.strokeStyle = "#cbd5e1";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(h.x, h.y);
        ctx.stroke();
        ctx.fillStyle = playing ? "#34d399" : "#64748b";
        ctx.beginPath();
        ctx.arc(h.x, h.y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      },
    });

    // 2 Guest Desks in front of Main Announcer
    [1.7, 3.15].forEach((gx) => {
      items.push({
        depth: gx + 3.65,
        draw: () => {
          drawIsoBox(gx, 3.35, 0, 1.1, 0.7, 0.6, "#3b475a", "#263143", "#161e2e");
          const b = iso(gx + 0.55, 3.65, 0.62);
          const h = iso(gx + 0.55, 4.05, 0.92);
          ctx.strokeStyle = "#94a3b8";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(b.x, b.y);
          ctx.lineTo(h.x, h.y);
          ctx.stroke();
        },
      });
    });

    // WAITING CHAIRS INSIDE RADIO STUDIO + NEXT-SHIFT STANDBY ANNOUNCER!
    items.push({
      depth: 0.55 + 4.45,
      draw: () => {
        drawIsoBox(0.32, 4.1, 0, 0.5, 0.85, 0.34, "#0f766e", "#115e59", "#134e4a");
        drawIsoBox(0.32, 4.1, 0.34, 0.12, 0.85, 0.42, "#14b8a6", "#0f766e", "#115e59");
      },
    });
    if (!closed) {
      items.push({
        depth: 0.75 + 4.55,
        draw: () =>
          drawMiniCharacter({
            x: 0.75,
            y: 4.55,
            name: `⏳ ${nextHostName}`,
            role: "standby",
            sitting: true,
            talking: false,
            bubble: standbyBubbleTimer > 0 ? standbyBubble : "",
            style: styleFor(nextHostName),
          }),
      });
    }

    // Front Viewing Glass Partition
    items.push({
      depth: 2.7 + 6.35,
      draw: () => {
        drawIsoBox(0.1, 6.22, 0, 5.35, 0.16, 0.55, "#475569", "#334155", "#1e293b");
        drawPoly(
          [iso(0.2, 6.3, 0.55), iso(5.35, 6.3, 0.55), iso(5.35, 6.3, 1.65), iso(0.2, 6.3, 1.65)],
          "rgba(56, 189, 248, 0.11)",
          "rgba(125, 211, 252, 0.45)",
          1.3
        );
      },
    });

    items.sort((a, b) => a.depth - b.depth);
    items.forEach((it) => it.draw());

    // Dark lights-out overlay + Cute Midnight Pocong when Closed!
    if (closed) {
      ctx.fillStyle = "rgba(3, 7, 18, 0.54)";
      ctx.fillRect(0, 0, W, H);
      drawMiniMidnightGhost();
    }

    // Floating Reactions & Music Notes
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

  function drawMiniCharacter(c) {
    const scale = TILE_W / 44;
    const s = (v) => Math.round(v * scale);
    const bob = c.talking ? Math.sin(time * 8) * 1.4 : Math.sin(time * 2.2 + c.x) * 0.5;
    const foot = iso(c.x, c.y, c.sitting ? 0.16 : 0);
    const px = Math.round(foot.x);
    const py = Math.round(foot.y - bob);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.32)";
    ctx.beginPath();
    ctx.ellipse(foot.x, foot.y + 1.5, s(7.5), s(3.8), 0, 0, Math.PI * 2);
    ctx.fill();

    // Torso
    ctx.fillStyle = c.style.shirt;
    ctx.fillRect(px - s(5.5), py - s(17), s(11), s(11));

    // Waving hand on reaction!
    if (c.waving) {
      const wv = Math.sin(time * 16) * 3;
      ctx.fillStyle = c.style.shirt;
      ctx.fillRect(px + s(5.5), py - s(20) + wv * 0.4, s(3.5), s(9));
      ctx.fillStyle = c.style.skin;
      ctx.fillRect(px + s(5.5), py - s(23) + wv * 0.4, s(3.5), s(3.5));
    }

    // Head + Hair
    ctx.fillStyle = c.style.skin;
    ctx.fillRect(px - s(5), py - s(27), s(10), s(10));
    ctx.fillStyle = c.style.hair;
    ctx.fillRect(px - s(5.5), py - s(29), s(11), s(4));

    // Headphones for host & staff
    if (c.role === "host" || c.role === "staff") {
      ctx.strokeStyle = c.role === "host" ? "#facc15" : "#38bdf8";
      ctx.lineWidth = Math.max(1.4, s(1.8));
      ctx.beginPath();
      ctx.arc(px, py - s(24), s(6), Math.PI, 0);
      ctx.stroke();
    }

    // Eyes
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - s(2.5), py - s(22.5), s(1.8), s(1.8));
    ctx.fillRect(px + s(1.2), py - s(22.5), s(1.8), s(1.8));

    // Nametag
    const tagY = py - s(35);
    ctx.font = `700 ${Math.max(8, Math.floor(8.8 * scale))}px 'Plus Jakarta Sans', sans-serif`;
    const nw = ctx.measureText(c.name).width + 10;
    ctx.fillStyle = c.role === "host" ? "rgba(6, 78, 59, 0.92)" : "rgba(15, 23, 42, 0.85)";
    roundRect(px - nw / 2, tagY - 7, nw, 14, 5);
    ctx.fill();
    ctx.strokeStyle = c.role === "host" ? "rgba(52, 211, 153, 0.75)" : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = 0.9;
    ctx.stroke();
    ctx.fillStyle = c.role === "host" ? "#a7f3d0" : "#e2e8f0";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.name, px, tagY + 0.5);

    // Speech Bubble
    if (c.bubble) {
      ctx.font = `600 ${Math.max(9, Math.floor(9.5 * scale))}px 'Plus Jakarta Sans', sans-serif`;
      const bw = Math.min(W - 24, ctx.measureText(c.bubble).width + 14);
      const bh = 19;
      const bx = Math.max(10, Math.min(W - bw - 10, px - bw / 2));
      const by = Math.max(48, tagY - 26);

      ctx.fillStyle = "rgba(255, 255, 255, 0.95)";
      roundRect(bx, by, bw, bh, 7);
      ctx.fill();
      ctx.fillStyle = "#064e3b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(c.bubble, bx + bw / 2, by + bh / 2 + 0.5);
    }
  }

  function drawMiniMidnightGhost() {
    const gx = 2.6 + Math.sin(time * 0.7) * 1.4;
    const gy = 3.6 + Math.cos(time * 0.5) * 0.9;
    const foot = iso(gx, gy, 0);
    const hop = Math.abs(Math.sin(time * 5.2)) * 10;
    const px = Math.round(foot.x);
    const py = Math.round(foot.y - hop);

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = "#f8fafc";
    roundRect(px - 6, py - 24, 12, 22, 5);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.fillRect(px - 2, py - 29, 4, 5);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(px - 3, py - 19, 2, 2.2);
    ctx.fillRect(px + 1, py - 19, 2, 2.2);
    ctx.fillStyle = "#f472b6";
    ctx.fillRect(px - 4.5, py - 16.5, 1.8, 1.4);
    ctx.fillRect(px + 2.8, py - 16.5, 1.8, 1.4);
    ctx.restore();
  }

  // =========================================================
  // 6. MAIN ANIMATION LOOP
  // =========================================================
  let noteTimer = 0;
  function tick(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    time += dt;

    const domHost = extractHostNameFromDOM();
    if (domHost !== "JB RADIO") hostName = domHost;

    const playing = isPlayingNow();
    if (playing && !lastPlaying) {
      hostBubble = "🔴 Live bareng kamu! 🎧";
      hostBubbleTimer = 4.5;
      hostWaveTimer = 2.0;
    }
    lastPlaying = playing;

    if (hostBubbleTimer > 0) hostBubbleTimer -= dt;
    if (hostWaveTimer > 0) hostWaveTimer -= dt;
    if (standbyBubbleTimer > 0) standbyBubbleTimer -= dt;

    // Occasional calm bubble from the next-shift announcer sitting in waiting chair!
    if (!isStudioClosed && hostBubbleTimer <= 0) {
      standbyCycleTimer -= dt;
      if (standbyCycleTimer <= 0) {
        standbyCycleTimer = 18 + Math.random() * 10;
        standbyBubble = nextShowLabel ? `⏳ Siap: ${nextShowLabel}` : "⏳ Siap sesi berikutnya!";
        standbyBubbleTimer = 4.5;
      }
    }

    if (playing) {
      noteTimer += dt;
      if (noteTimer > 0.9) {
        noteTimer = 0;
        const p = iso(2.95, 1.9, 1.1);
        particles.push({
          x: p.x + (Math.random() - 0.5) * 14,
          y: p.y,
          vx: (Math.random() - 0.5) * 14,
          vy: -22 - Math.random() * 14,
          alpha: 0.95,
          symbol: Math.random() > 0.5 ? "♪" : "♫",
          size: 13,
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

    drawIsometricStudio(playing);
    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
