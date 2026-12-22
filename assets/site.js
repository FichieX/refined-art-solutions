// ---------- Motion ----------
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;
root.classList.add('js');
const hero = document.querySelector('.hero');
const stage = document.querySelector('.stage');
let heroSeen = true;
let paused = calm;

// Themes: each one swaps the photo and relights the page
const themeBtns = [...document.querySelectorAll('.themes [data-led]')];
const sets = ['.led', '.floor'].map((s) => [...document.querySelectorAll(`${s} .slide`)]);
let theme = 0;
const load = (i) => sets.map((set) => {
  if (set[i].dataset.src) { set[i].src = set[i].dataset.src; delete set[i].dataset.src; }
  return set[i];
});
const setTheme = async (i) => {
  theme = i;
  themeBtns.forEach((b, n) => b.setAttribute('aria-pressed', n === i));
  await load(i)[0].decode().catch(() => {});
  if (theme !== i) return;
  sets.forEach((set) => set.forEach((img, n) => {
    img.classList.toggle('on', n === i);
    img.setAttribute('aria-hidden', n !== i);
  }));
  root.style.setProperty('--led', themeBtns[i].dataset.led);
};
let auto = !calm;
themeBtns.forEach((b, i) => b.addEventListener('click', () => { auto = false; setTheme(i); }));
if (!calm) {
  addEventListener('load', () => load(1));
  setInterval(() => {
    if (!auto || paused || !heroSeen || document.hidden) return;
    const next = (theme + 1) % themeBtns.length;
    setTheme(next).then(() => load((next + 1) % themeBtns.length));
  }, 5000);
}

// Pause button stops everything that moves by itself in the hero
const pauseBtn = document.querySelector('.pause');
const still = () => hero.classList.toggle('still', paused || !heroSeen);
pauseBtn.addEventListener('click', () => {
  paused = !paused;
  pauseBtn.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
  still();
  if (!paused) requestAnimationFrame(sparkle);
});

// Disco-ball reflections drifting across the hero
const canvas = document.querySelector('.sparks');
const ctx = canvas.getContext('2d');
let W = 0, H = 0, spots = [], last = 0, running = false;
const size = () => {
  const d = Math.min(devicePixelRatio, 2);
  W = hero.clientWidth; H = hero.clientHeight;
  canvas.width = W * d; canvas.height = H * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  spots = Array.from({ length: Math.round(Math.min(70, W / 14)) }, () => ({
    x: Math.random() * W, y: Math.random() * H, r: 2 + Math.random() * 6,
    v: 10 + Math.random() * 26, t: Math.random() * 6.3,
  }));
  if (calm) paint(0);
};
const paint = (dt) => {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = getComputedStyle(root).getPropertyValue('--led');
  for (const s of spots) {
    s.x += s.v * dt; s.t += dt * 1.6;
    if (s.x > W + 20) s.x = -20;
    ctx.globalAlpha = 0.05 + 0.2 * Math.max(0, Math.sin(s.t));
    ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.5, s.r, 0.3, 0, 7); ctx.fill();
  }
};
function sparkle(now) {
  if (paused || !heroSeen) { running = false; return; }
  paint(running ? Math.min((now - last) / 1000, 0.05) : 0);
  running = true; last = now;
  requestAnimationFrame(sparkle);
}
size();
let lastW = innerWidth;
addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; size(); } });
new IntersectionObserver(([e]) => {
  const was = heroSeen;
  heroSeen = e.isIntersecting;
  still();
  if (heroSeen && !was && !paused) requestAnimationFrame(sparkle);
}).observe(hero);
if (!calm) requestAnimationFrame(sparkle);

// Pointer tilt: the hero room and service photos lean toward the cursor
const tilt = (zone, target) => {
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = zone.getBoundingClientRect();
    target.style.setProperty('--rx', ((e.clientX - b.left) / b.width) * 2 - 1);
    target.style.setProperty('--ry', ((e.clientY - b.top) / b.height) * 2 - 1);
  });
  zone.addEventListener('pointerleave', () => {
    target.style.setProperty('--rx', 0); target.style.setProperty('--ry', 0);
  });
};
if (!calm) {
  tilt(hero, stage);
  document.querySelectorAll('.pic').forEach((p) => tilt(p.parentElement, p));
}
document.querySelectorAll('.plan').forEach((p) => p.addEventListener('pointermove', (e) => {
  const b = p.getBoundingClientRect();
  p.style.setProperty('--mx', `${e.clientX - b.left}px`);
  p.style.setProperty('--my', `${e.clientY - b.top}px`);
}));

// Service photos wipe in once
const reveal = new IntersectionObserver((list) => list.forEach((e) => {
  if (!e.isIntersecting) return;
  e.target.firstElementChild.classList.add('in');
  reveal.unobserve(e.target);
}), { threshold: 0.15 });
document.querySelectorAll('.svcs article').forEach((a) => {
  a.firstElementChild.addEventListener('animationend', (e) => e.currentTarget.classList.add('done'));
  reveal.observe(a);
});

// Gallery rail: photos turn like mirror panels as they pass the centre
const rail = document.querySelector('.rail');
const panels = [...rail.children];
let railTick = false;
const turn = () => {
  railTick = false;
  const mid = rail.scrollLeft + rail.clientWidth / 2;
  panels.forEach((p) => {
    const d = Math.max(-1, Math.min(1, (p.offsetLeft - rail.offsetLeft + p.offsetWidth / 2 - mid) / (rail.clientWidth * 0.6)));
    p.style.setProperty('--p', d.toFixed(3));
    p.style.setProperty('--a', Math.abs(d).toFixed(3));
  });
};
const queueTurn = () => { if (!railTick) { railTick = true; requestAnimationFrame(turn); } };
rail.addEventListener('scroll', queueTurn, { passive: true });
addEventListener('resize', queueTurn);
turn();
document.querySelectorAll('.arrows [data-dir]').forEach((b) => b.addEventListener('click', () =>
  rail.scrollBy({ left: b.dataset.dir * rail.clientWidth * 0.6, behavior: calm ? 'auto' : 'smooth' })));
let grab = null;
let dragged = false;
rail.addEventListener('pointerdown', (e) => {
  dragged = false;
  if (e.pointerType === 'mouse' && e.button === 0) grab = { x: e.clientX, left: rail.scrollLeft };
});
addEventListener('pointermove', (e) => {
  if (!grab) return;
  if (Math.abs(e.clientX - grab.x) > 6) { dragged = true; rail.classList.add('drag'); }
  if (dragged) rail.scrollLeft = grab.left - (e.clientX - grab.x);
});
addEventListener('pointerup', () => { grab = null; rail.classList.remove('drag'); });
rail.addEventListener('dragstart', (e) => e.preventDefault());
rail.addEventListener('click', (e) => { if (dragged && e.detail) { e.stopPropagation(); e.preventDefault(); } }, true);

// Scrolling pushes the hero camera into the mirror
if (!calm) {
  addEventListener('scroll', () => {
    if (heroSeen) stage.style.setProperty('--push', Math.min(1, scrollY / hero.offsetHeight).toFixed(3));
  }, { passive: true });
}

// Walk-through video plays while on screen, unless the visitor paused it or is saving data
const video = document.querySelector('.lead-svc video');
if (!calm && !navigator.connection?.saveData) {
  let auto = false;
  let stopped = false;
  video.addEventListener('pause', () => { if (!auto) stopped = true; auto = false; });
  video.addEventListener('play', () => { stopped = false; });
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !stopped) video.play().catch(() => {});
    else if (!e.isIntersecting && !video.paused) { auto = true; video.pause(); }
  }, { threshold: 0.4 }).observe(video);
}

// Gold confetti when an inquiry is sent
function confetti(from) {
  if (calm) return;
  const c = document.createElement('canvas');
  c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight;
  document.body.append(c);
  const g = c.getContext('2d');
  const b = from.getBoundingClientRect();
  const colours = ['#DDB95C', '#EDD08A', '#FFFDF6', getComputedStyle(root).getPropertyValue('--led')];
  const bits = Array.from({ length: 130 }, (_, i) => ({
    x: b.left + b.width / 2, y: b.top, vx: (Math.random() - 0.5) * 900, vy: -300 - Math.random() * 650,
    a: Math.random() * 6, s: 5 + Math.random() * 7, c: colours[i % 4],
  }));
  let t0 = performance.now();
  const end = t0 + 2600;
  const step = (now) => {
    const dt = Math.min((now - t0) / 1000, 0.05); t0 = now;
    g.clearRect(0, 0, c.width, c.height);
    for (const p of bits) {
      p.vy += 1100 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.a += 7 * dt;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, Math.cos(p.a * 1.7));
      g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); g.restore();
    }
    if (now < end) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}

// ---------- Page ----------
// Mobile menu
const burger = document.querySelector('.burger');
const nav = document.getElementById('nav');
const setMenu = (open) => {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', open);
};
burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); }
});

// Service buttons preselect the matching option in the booking form
document.querySelectorAll('[data-service]').forEach((link) => {
  link.addEventListener('click', () => {
    document.getElementById('serviceType').value = link.dataset.service;
  });
});

// Event date can't be in the past (visitor's local date)
const now = new Date();
document.getElementById('eventDate').min =
  new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

// Photo viewer
const viewer = document.getElementById('viewer');
const shots = [...document.querySelectorAll('.shot')];
let current = 0;
const show = (i) => {
  current = (i + shots.length) % shots.length;
  const shot = shots[current];
  const img = viewer.querySelector('img');
  img.src = shot.dataset.full;
  img.alt = shot.querySelector('img').alt;
  viewer.querySelector('figcaption').textContent = shot.querySelector('strong').textContent;
};
shots.forEach((shot, i) => shot.addEventListener('click', () => { show(i); viewer.showModal(); }));
viewer.querySelector('.close').addEventListener('click', () => viewer.close());
viewer.querySelector('.prev').addEventListener('click', () => show(current - 1));
viewer.querySelector('.next').addEventListener('click', () => show(current + 1));
viewer.addEventListener('click', (e) => { if (e.target === viewer) viewer.close(); });
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') show(current - 1);
  if (e.key === 'ArrowRight') show(current + 1);
});

// Booking form: goes to email through Formspree only. Do not add a WhatsApp redirect here.
document.querySelectorAll('form[data-formspree="true"]').forEach((form) => {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    e.stopImmediatePropagation();
    const btn = form.querySelector('[type="submit"]');
    const status = form.querySelector('.formspree-status');
    const label = btn.textContent;
    const say = (text, kind) => { status.textContent = text; status.className = `formspree-status full ${kind}`; };
    btn.disabled = true;
    btn.textContent = 'Sending…';
    say('', '');
    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' },
      });
      if (res.ok) {
        say('Thank you! Your inquiry has been sent to Refined Art Solutions.', 'ok');
        form.reset();
        confetti(btn);
      } else {
        const data = await res.json().catch(() => ({}));
        say(data.errors ? data.errors.map((err) => err.message).join(', ')
          : 'Submission failed. Please try again or email kay@refinedartsolutions.com.', 'bad');
      }
    } catch {
      say('Network error. Please try again or email kay@refinedartsolutions.com.', 'bad');
    } finally {
      btn.disabled = false;
      btn.textContent = label;
    }
  }, true);
});
