// Layout dos quadros (fundo, cartão de cena e posição dos personagens).
// Os valores horizontais (1920x1080) são os mesmos de antes; o formato vertical
// (1080x1920, 9:16 para Shorts/Reels/TikTok) recalcula as posições a partir de width/height.

export const isVertical = (width: number, height: number) => height > width;

const n = (value: number) => Math.round(value * 10) / 10;

// Fundo: céu com gradiente, sol e duas colinas. As coordenadas de referência são 1920x1080.
export function backgroundSvgFor(width: number, height: number) {
  const sx = width / 1920;
  const sy = height / 1080;
  const sun = { cx: n(1570 * sx), cy: n(180 * sy), r: n(90 * Math.min(sx, sy)) };
  const hillBack = `M0 ${n(720 * sy)} Q${n(350 * sx)} ${n(600 * sy)} ${n(700 * sx)} ${n(740 * sy)} T${n(1400 * sx)} ${n(720 * sy)} T${n(2100 * sx)} ${n(730 * sy)} V${height} H0Z`;
  const hillFront = `M0 ${n(850 * sy)} Q${n(400 * sx)} ${n(760 * sy)} ${n(850 * sx)} ${n(860 * sy)} T${n(1700 * sx)} ${n(850 * sy)} T${n(2200 * sx)} ${n(830 * sy)} V${height} H0Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><linearGradient id="bg" x2="0" y2="1"><stop stop-color="#a8dadc"/><stop offset="1" stop-color="#f1faee"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#bg)"/><circle cx="${sun.cx}" cy="${sun.cy}" r="${sun.r}" fill="#ffd166"/><path d="${hillBack}" fill="#95d5b2"/><path d="${hillFront}" fill="#74c69d"/></svg>`;
}

const escapeXml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[c]!));

// Cartão de cena: local no topo e ação numa faixa inferior. Não desenha o título:
// o título vira o gancho animado nos primeiros segundos (ver captions.ts).
export function sceneCardSvg(setting: string, action: string, width: number, height: number) {
  const vertical = isVertical(width, height);
  const margin = vertical ? 60 : 100;
  const settingSize = vertical ? 40 : 30;
  const settingText = escapeXml(setting.slice(0, vertical ? 40 : 120));
  const actionText = escapeXml(action.slice(0, vertical ? 60 : 115));
  const barY = height - 150;
  const barX = vertical ? 50 : 70;
  const barWidth = width - barX * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><text x="${margin}" y="${vertical ? 150 : 180}" font-family="sans-serif" font-size="${settingSize}" fill="#355070">${settingText}</text><rect x="${barX}" y="${barY}" width="${barWidth}" height="100" rx="28" fill="#fff" opacity=".88"/><text x="${barX + 40}" y="${barY + 60}" font-family="sans-serif" font-size="30" fill="#264653">${actionText}</text></svg>`;
}

// Posição do personagem i (de `count`) na cena, em coordenadas do sprite.
// O sprite é desenhado a 2x e deslocado: x final = 2 * valor - 110.
export function spriteRootX(index: number, count: number, width: number, height: number) {
  if (!isVertical(width, height)) return 240 + index * 240; // layout horizontal original
  const slot = (width * (index + 1)) / (count + 1); // centro da faixa do personagem
  return (slot + 110) / 2;
}

// Altura do personagem: no horizontal fica acima do meio; no vertical, perto do centro-baixo.
export function spriteRootY(width: number, height: number) {
  if (!isVertical(width, height)) return 310;
  return (height * 0.46 + 160) / 2;
}
