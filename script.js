(function () {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function parseConfig() {
    const fallback = {
      sisterName: "Leydi",
      visibleDate: "1 de marzo",
      letterMessage: "Feliz cumple.",
      wishes: ["Que seas muy feliz hoy y siempre."]
    };

    if (typeof window.APP_CONFIG === "object" && window.APP_CONFIG) {
      return {
        ...fallback,
        ...window.APP_CONFIG,
        wishes: Array.isArray(window.APP_CONFIG.wishes) && window.APP_CONFIG.wishes.length ? window.APP_CONFIG.wishes : fallback.wishes
      };
    }

    const configEl = document.getElementById("app-config");
    if (!configEl) return fallback;

    try {
      const parsed = JSON.parse(configEl.textContent || "{}");
      return {
        ...fallback,
        ...parsed,
        wishes: Array.isArray(parsed.wishes) && parsed.wishes.length ? parsed.wishes : fallback.wishes
      };
    } catch (error) {
      console.warn("No se pudo leer CONFIG, usando valores por defecto.", error);
      return fallback;
    }
  }

  function shuffle(array) {
    const list = [...array];
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  const config = parseConfig();
  const pageName = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const isHomePage = pageName === "" || pageName === "index.html";
  const isLetterPage = pageName === "carta.html";
  const isWishesPage = pageName === "deseos.html";

  const AUDIO_TRACK_KEY = "birthday:audio-track";
  const AUDIO_UNLOCK_KEY = "birthday:audio-unlocked";
  const TRACKS = {
    birthday: "cumpleaños.mp3",
    mananitas: "mañanitas.mp3"
  };
  const AUDIO_FADE_IN_MS = 900;
  const AUDIO_TARGET_VOLUME = 1;
  const backgroundAudio = new Audio();
  backgroundAudio.preload = "auto";
  backgroundAudio.loop = true;
  backgroundAudio.volume = AUDIO_TARGET_VOLUME;
  let currentTrack = "";
  let hasUnlockListener = false;
  let fadeIntervalId = null;

  const heroTitle = document.getElementById("hero-title");
  const jarTitle = document.getElementById("jar-title");
  const visibleDate = document.getElementById("visible-date");
  const letterPaper = document.getElementById("letter-paper");
  const openSurpriseBtn = document.getElementById("open-surprise");
  const hero = document.getElementById("hero");
  const letterSection = document.getElementById("letter");
  const jarSection = document.getElementById("jar");
  const envelope = document.getElementById("envelope");
  const toJarFromLetterBtn = document.getElementById("to-jar-from-letter");
  const addWishBtn = document.getElementById("add-wish");
  const jarContent = document.getElementById("jar-content");
  const jarBody = document.querySelector(".jar-body");
  const sparkles = document.getElementById("sparkles");

  if (heroTitle) {
    heroTitle.textContent = `¡Feliz cumpleaños, ${config.sisterName}!`;
  }
  if (visibleDate) {
    visibleDate.textContent = config.visibleDate;
  }
  if (letterPaper) {
    letterPaper.textContent = config.letterMessage;
  }
  if (jarTitle) {
    jarTitle.textContent = `Deseos para ${config.sisterName}`;
  }

  function saveFlag(key, value) {
    try {
      sessionStorage.setItem(key, value ? "1" : "0");
    } catch (error) {
      console.warn("No se pudo guardar el estado en sessionStorage.", error);
    }
  }

  function readFlag(key) {
    try {
      return sessionStorage.getItem(key) === "1";
    } catch (error) {
      console.warn("No se pudo leer el estado en sessionStorage.", error);
      return false;
    }
  }

  function saveLocalValue(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      console.warn("No se pudo guardar el estado en localStorage.", error);
    }
  }

  function readLocalValue(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      console.warn("No se pudo leer el estado en localStorage.", error);
      return null;
    }
  }

  function saveAudioTrack(trackName) {
    if (!TRACKS[trackName]) return;
    saveLocalValue(AUDIO_TRACK_KEY, trackName);
  }

  function readAudioTrack() {
    const stored = readLocalValue(AUDIO_TRACK_KEY);
    return TRACKS[stored] ? stored : null;
  }

  function getDefaultTrackByPage() {
    if (isWishesPage) return "mananitas";
    return "birthday";
  }

  function markAudioUnlocked(unlocked) {
    saveLocalValue(AUDIO_UNLOCK_KEY, unlocked ? "1" : "0");
  }

  function isAudioUnlocked() {
    return readLocalValue(AUDIO_UNLOCK_KEY) === "1";
  }

  function setTrackSource(trackName) {
    if (!TRACKS[trackName] || currentTrack === trackName) return;
    clearVolumeFade();
    backgroundAudio.pause();
    backgroundAudio.src = TRACKS[trackName];
    backgroundAudio.load();
    currentTrack = trackName;
  }

  function clearVolumeFade() {
    if (!fadeIntervalId) return;
    window.clearInterval(fadeIntervalId);
    fadeIntervalId = null;
  }

  function fadeInAudio(duration = AUDIO_FADE_IN_MS) {
    clearVolumeFade();
    if (reduceMotion || duration <= 0) {
      backgroundAudio.volume = AUDIO_TARGET_VOLUME;
      return;
    }

    const startVolume = Math.max(0, Math.min(backgroundAudio.volume, AUDIO_TARGET_VOLUME));
    const steps = Math.max(1, Math.round(duration / 50));
    let step = 0;

    fadeIntervalId = window.setInterval(() => {
      step += 1;
      const progress = Math.min(step / steps, 1);
      backgroundAudio.volume = startVolume + (AUDIO_TARGET_VOLUME - startVolume) * progress;
      if (progress >= 1) {
        clearVolumeFade();
      }
    }, 50);
  }

  function stopAudio() {
    clearVolumeFade();
    backgroundAudio.pause();
    backgroundAudio.volume = AUDIO_TARGET_VOLUME;
  }

  function attachUnlockListeners() {
    if (hasUnlockListener) return;
    hasUnlockListener = true;
    const unlockAndPlay = () => {
      hasUnlockListener = false;
      const desiredTrack = readAudioTrack() || getDefaultTrackByPage();
      playTrack(desiredTrack);
    };
    window.addEventListener("pointerdown", unlockAndPlay, { once: true });
    window.addEventListener("keydown", unlockAndPlay, { once: true });
    window.addEventListener("touchstart", unlockAndPlay, { once: true, passive: true });
  }

  function playTrack(trackName, options = {}) {
    const forceRestart = Boolean(options.forceRestart);
    if (!TRACKS[trackName]) return;
    saveAudioTrack(trackName);
    const isSameTrack = currentTrack === trackName;
    if (!isSameTrack) {
      setTrackSource(trackName);
    } else if (forceRestart) {
      backgroundAudio.currentTime = 0;
    }

    clearVolumeFade();
    backgroundAudio.volume = 0;
    const playPromise = backgroundAudio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise
        .then(() => {
          markAudioUnlocked(true);
          fadeInAudio();
        })
        .catch(() => {
          backgroundAudio.volume = AUDIO_TARGET_VOLUME;
          attachUnlockListeners();
        });
    } else {
      markAudioUnlocked(true);
      fadeInAudio();
    }
  }

  function initAudioForPage() {
    if (isHomePage) {
      return;
    }

    if (isLetterPage) {
      saveAudioTrack("birthday");
      playTrack("birthday");
      return;
    }

    if (isWishesPage) {
      saveAudioTrack("mananitas");
      playTrack("mananitas");
      return;
    }

    if (isAudioUnlocked()) {
      const desiredTrack = readAudioTrack() || getDefaultTrackByPage();
      playTrack(desiredTrack);
    }
  }

  function goTo(url, delay = 0) {
    window.setTimeout(() => {
      window.location.href = url;
    }, delay);
  }

  let isEnvelopeOpen = readFlag("birthday:envelope-opened");

  function unlockSection(section) {
    if (!section || !section.classList.contains("locked")) return;
    section.classList.remove("locked");
    section.classList.add("unlocked");
    window.setTimeout(() => section.classList.remove("unlocked"), 620);
  }

  function setEnvelopeState(open) {
    isEnvelopeOpen = open;
    if (envelope) {
      envelope.classList.toggle("is-open", open);
    }
    if (toJarFromLetterBtn) {
      toJarFromLetterBtn.disabled = !open;
    }
    saveFlag("birthday:envelope-opened", open);
  }

  function toggleEnvelope() {
    if (!envelope) return;
    const willOpen = !isEnvelopeOpen;
    setEnvelopeState(willOpen);
    if (willOpen) {
      launchConfetti(80, 1300);
    }
  }

  if (envelope) {
    setEnvelopeState(isEnvelopeOpen);
    envelope.addEventListener("click", toggleEnvelope);
    envelope.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        toggleEnvelope();
      }
    });
  }

  function smoothScrollTo(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
  }

  if (openSurpriseBtn) {
    openSurpriseBtn.addEventListener("click", () => {
      saveAudioTrack("birthday");
      if (hero) {
        hero.classList.add("is-celebrating");
      }
      unlockSection(letterSection);
      launchConfetti(180, 2200);
      if (isHomePage) {
        saveFlag("birthday:started", true);
        goTo("carta.html", reduceMotion ? 0 : 540);
      } else {
        smoothScrollTo("letter");
      }
      if (hero) {
        window.setTimeout(() => hero.classList.remove("is-celebrating"), 650);
      }
    });
  }

  if (toJarFromLetterBtn) {
    toJarFromLetterBtn.addEventListener("click", () => {
      if (!isEnvelopeOpen && envelope) {
        envelope.classList.remove("needs-open");
        void envelope.offsetWidth;
        envelope.classList.add("needs-open");
        return;
      }

      unlockSection(jarSection);
      launchConfetti(80, 900);
      saveAudioTrack("mananitas");
      stopAudio();
      if (isLetterPage) {
        goTo("deseos.html", reduceMotion ? 0 : 340);
      } else {
        window.setTimeout(() => smoothScrollTo("jar"), reduceMotion ? 0 : 120);
      }
    });
  }

  // Frasco de deseos
  let bag = [];

  function nextWish() {
    if (bag.length === 0) bag = shuffle(config.wishes);
    return bag.pop();
  }

  function createWishBubble(text) {
    const bubble = document.createElement("span");
    bubble.className = "wish-bubble";
    bubble.textContent = `❤ ${text}`;
    jarContent.appendChild(bubble);

    // Mantener visual limpio
    const maxVisible = 14;
    while (jarContent.children.length > maxVisible) {
      jarContent.removeChild(jarContent.firstElementChild);
    }
  }

  function dropWishVisual(text) {
    if (!jarBody) return;
    const drop = document.createElement("span");
    drop.className = "wish-drop";
    drop.textContent = "❤";
    const x = 20 + Math.random() * 60;
    drop.style.left = `${x}%`;
    jarBody.appendChild(drop);
    drop.addEventListener("animationend", () => {
      drop.remove();
      createWishBubble(text);
    }, { once: true });
  }

  if (addWishBtn) {
    addWishBtn.addEventListener("click", () => {
      unlockSection(jarSection);
      if (jarSection) {
        jarSection.classList.add("is-glowing");
      }
      addWishBtn.classList.remove("is-bloom");
      void addWishBtn.offsetWidth;
      addWishBtn.classList.add("is-bloom");
      const wish = nextWish();
      if (reduceMotion) {
        createWishBubble(wish);
      } else {
        dropWishVisual(wish);
      }
      launchConfetti(34, 620);
      window.setTimeout(() => addWishBtn.classList.remove("is-bloom"), 460);
      if (jarSection) {
        window.setTimeout(() => jarSection.classList.remove("is-glowing"), 480);
      }
    });
  }

  function launchSparkles() {
    if (!sparkles || reduceMotion) return;
    const symbols = ["✦", "✧", "✿", "❤"];
    window.setInterval(() => {
      const item = document.createElement("span");
      item.className = "sparkle";
      item.textContent = symbols[Math.floor(Math.random() * symbols.length)];
      item.style.left = `${Math.random() * 100}%`;
      item.style.animationDuration = `${3 + Math.random() * 2.4}s`;
      sparkles.appendChild(item);
      window.setTimeout(() => item.remove(), 5600);
    }, 440);
  }

  function launchPartyLoop() {
    if (reduceMotion) return;
    window.setInterval(() => {
      launchConfetti(26, 700);
    }, 9000);
  }

  // Confetti simple con canvas
  const canvas = document.getElementById("confetti-canvas");
  const ctx = canvas ? canvas.getContext("2d") : null;
  let particles = [];
  let animationId = null;

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function makeParticles(amount) {
    const colors = ["#f48fb1", "#f9d976", "#d0a1ff", "#f8b8ce", "#ffcfa8"];
    particles = Array.from({ length: amount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * -canvas.height,
      r: 3 + Math.random() * 5,
      c: colors[Math.floor(Math.random() * colors.length)],
      vx: -2 + Math.random() * 4,
      vy: 2 + Math.random() * 4,
      a: 0.6 + Math.random() * 0.4,
      rot: Math.random() * Math.PI,
      vr: -0.1 + Math.random() * 0.2
    }));
  }

  function drawFrame() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      p.vy += 0.03;

      ctx.save();
      ctx.globalAlpha = p.a;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.4);
      ctx.restore();
    }
  }

  function launchConfetti(amount = 140, duration = 2200) {
    if (reduceMotion || !ctx || !canvas) return;
    resizeCanvas();
    makeParticles(amount);

    const endAt = performance.now() + duration;

    function tick(now) {
      drawFrame();
      if (now < endAt) {
        animationId = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(animationId);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }

    cancelAnimationFrame(animationId);
    animationId = requestAnimationFrame(tick);
  }

  window.addEventListener("resize", resizeCanvas);
  initAudioForPage();
  resizeCanvas();
  launchSparkles();
  launchPartyLoop();
})();
