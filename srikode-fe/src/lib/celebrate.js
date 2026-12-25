/**
 * "Celebrate" on the festival bar: the festival's emoji and themed confetti rain over the whole screen
 * for a few seconds. Built straight in the page (no React state), and cleaned up when it ends.
 */

// Emoji and paper colours for each look picked in the admin
const THEMES = {
  snow: { emoji: ["❄️", "⛄", "🎄", "⭐", "🎁", "🔔"], paper: ["#93c5fd", "#ffffff", "#ef4444", "#22c55e"] },
  fireworks: { emoji: ["🎆", "🎇", "✨", "🎉", "🥳", "🍾"], paper: ["#f59e0b", "#ec4899", "#3b82f6", "#10b981"] },
  diyas: { emoji: ["🪔", "✨", "🎆", "🌟", "🪷"], paper: ["#f59e0b", "#f97316", "#facc15", "#e11d48"] },
  colours: { emoji: ["🎨", "💦", "🌈"], paper: ["#ec4899", "#facc15", "#22c55e", "#3b82f6", "#a855f7", "#f97316"] },
  kites: { emoji: ["🪁", "☀️", "🌾"], paper: ["#f97316", "#facc15", "#3b82f6", "#ec4899"] },
  tricolour: { emoji: ["🪁", "✨"], paper: ["#f97316", "#ffffff", "#16a34a", "#1e3a8a"] },
  crescent: { emoji: ["🌙", "⭐", "✨", "🏮"], paper: ["#10b981", "#facc15", "#a7f3d0"] },
  petals: { emoji: ["🌸", "🌼", "🏵️", "🪷", "💐"], paper: ["#fb923c", "#facc15", "#f43f5e"] },
  embers: { emoji: ["🔥", "✨", "🪔", "🌾"], paper: ["#f59e0b", "#fb923c", "#facc15"] },
  none: { emoji: ["🎉", "✨", "🥳", "🎊"], paper: ["#3b82f6", "#ec4899", "#f59e0b", "#10b981"] },
};

let running = 0;

export function celebrate(festival) {
  if (typeof document === "undefined" || running >= 2) return;
  const theme = THEMES[festival?.decor] || THEMES.none;
  // The festival's own emoji shows up most ("flag" is drawn on the bar, so here it becomes paper only)
  const own = festival?.emoji && festival.emoji !== "flag" ? [festival.emoji, festival.emoji, festival.emoji] : [];
  const emoji = [...own, ...theme.emoji];
  const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText = "position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:80";
  document.body.appendChild(layer);
  running++;

  const H = window.innerHeight;
  const count = calm ? 14 : window.innerWidth < 640 ? 45 : 80;
  let longest = 0;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement("span");
    const isPaper = Math.random() < 0.35 || emoji.length === 0;
    if (isPaper) {
      const w = 6 + Math.random() * 6;
      piece.style.cssText = `position:absolute;top:0;width:${w}px;height:${w * 0.45}px;border-radius:2px;background:${theme.paper[i % theme.paper.length]};box-shadow:0 0 0 0.5px rgba(0,0,0,0.08)`;
    } else {
      piece.textContent = emoji[Math.floor(Math.random() * emoji.length)];
      piece.style.cssText = `position:absolute;top:0;line-height:1;font-size:${18 + Math.random() * 18}px`;
    }
    piece.style.left = `${Math.random() * 100}%`;
    layer.appendChild(piece);

    const delay = Math.random() * (calm ? 200 : 900);
    const duration = calm ? 1600 : 2600 + Math.random() * 2200;
    longest = Math.max(longest, delay + duration);

    if (calm) {
      // Gentle: fade in place instead of falling
      piece.style.top = `${10 + Math.random() * 70}%`;
      piece.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration, delay, fill: "both" });
      continue;
    }
    const sway = (Math.random() - 0.5) * 160;
    const spin = (Math.random() - 0.5) * 720;
    piece.animate(
      [
        { transform: "translate(0, -40px) rotate(0deg)", opacity: 1 },
        { transform: `translate(${sway * 0.6}px, ${H * 0.5}px) rotate(${spin / 2}deg)`, opacity: 1, offset: 0.5 },
        { transform: `translate(${sway}px, ${H + 40}px) rotate(${spin}deg)`, opacity: 0.9 },
      ],
      { duration, delay, easing: "cubic-bezier(.25,.6,.5,1)", fill: "both" }
    );
  }

  setTimeout(() => {
    layer.remove();
    running--;
  }, longest + 100);
}
