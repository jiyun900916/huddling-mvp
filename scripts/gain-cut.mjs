// 대문 '로그인하면' 칸의 오린 봉투 사진 만들기 (LandingGain, D394): node scripts/gain-cut.mjs
// 원본(502px)과 오린 자리를 2배로 키우고 가장자리를 매끈하게 다듬어요. 원래 예시 사진은 바꾸지 않아요
import sharp from "sharp";
const DIR = "public/samples/moru", SIZE = 1000;
const cut = await sharp(`${DIR}/cut/03.webp`).ensureAlpha().extractChannel(3).png().toBuffer();
const soft = await sharp(cut).resize(SIZE, SIZE, { kernel: "cubic" }).blur(5).toColourspace("b-w").raw().toBuffer();
// 흐린 띠에서 안쪽(75% 위)만 남겨요 → 계단은 펴지고, 가장자리에 남던 원래 배경은 깎여요
const alpha = Buffer.from(soft.map((v) => Math.max(0, Math.min(255, (v - 190) * 6 + 128))));
for (const [from, to] of [["03", "cut/03-smooth"], ["mood/03-sunset", "cut/03-smooth-sunset"]]) {
  const rgb = await sharp(`${DIR}/${from}.webp`).removeAlpha().resize(SIZE, SIZE, { kernel: "lanczos3" }).raw().toBuffer();
  const info = await sharp(rgb, { raw: { width: SIZE, height: SIZE, channels: 3 } }).joinChannel(alpha, { raw: { width: SIZE, height: SIZE, channels: 1 } }).webp({ quality: 84, alphaQuality: 95 }).toFile(`${DIR}/${to}.webp`);
  console.log(to, info.channels, Math.round(info.size / 1024) + "KB");
}
