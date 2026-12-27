// 📣 소식 그림 '칸을 창으로' (D349): node scripts/news-panels.mjs → public/news/panels-1 · 2.webp (붙인 모습 · 뗀 모습)
import sharp from "sharp";
const K = 2; // 192×240 의 두 배로 그려서 또렷하게 줄여요
const photo = async (n, w, h, r = 8) => {
  const mask = Buffer.from(`<svg width="${w * K}" height="${h * K}"><rect width="100%" height="100%" rx="${r * K}"/></svg>`);
  return sharp(`public/samples/moru/${n}.webp`).resize(w * K, h * K, { fit: "cover" }).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
};
const chips = (x, y) => ["#19382B", "#4D2C21", "#E56926"].map((c, i) => `<rect x="${x + i * 22}" y="${y}" width="18" height="18" rx="5" fill="${c}"/>`).join("");
const bar = (x, y, w, c = "#8A94A3") => `<rect x="${x}" y="${y}" width="${w}" height="7" rx="3.5" fill="${c}"/>`;
const panel = (x, y, h) => `${bar(x + 12, y + 14, 34, "#2563EB")}${chips(x + 12, y + 34)}${bar(x + 12, y + 66, 46)}${chips(x + 12, y + 84)}${bar(x + 12, y + h - 22, 28, "#1B2433")}`;
const svg = (s) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${192 * K}" height="${240 * K}" viewBox="0 0 192 240">${s}</svg>`);
const save = (list, name) => sharp({ create: { width: 192 * K, height: 240 * K, channels: 3, background: "#FAFCFD" } }).composite(list).png().toBuffer().then((b) => sharp(b).resize(192, 240).webp({ quality: 88 }).toFile(`public/news/${name}.webp`));
const at = (input, x, y) => ({ input, left: x * K, top: y * K });
// 1 붙인 모습: 오른쪽이 칸으로 막혀 사진이 좁아요
await save([
  at(await photo("01", 78, 68), 10, 14), at(await photo("06", 78, 68), 10, 90), at(await photo("03", 78, 60), 10, 166),
  at(svg(`<rect x="100" y="0" width="92" height="240" fill="#FFFFFF"/><rect x="99" width="1.5" height="240" fill="#DDE2E8"/>${panel(100, 6, 150)}`), 0, 0),
], "panels-1");
// 2 뗀 모습: 보드가 넓어지고 창이 그 위에 떠요
await save([
  at(await photo("01", 172, 104), 10, 14), at(await photo("06", 82, 100), 10, 126), at(await photo("03", 82, 100), 100, 126),
  at(svg(`<defs><filter id="s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="5" stdDeviation="6" flood-color="#1B2433" flood-opacity=".32"/></filter></defs><rect x="78" y="60" width="92" height="150" rx="12" fill="#FFFFFF" filter="url(#s)"/>${panel(78, 60, 150)}`), 0, 0),
], "panels-2");
