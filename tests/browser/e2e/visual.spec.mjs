// 📸 화면 사진 비교: 기준 사진과 픽셀로 견줘서 바뀐 곳을 찾아요
// - 처음 한 번, 그리고 일부러 화면을 바꾼 뒤에는 기준을 다시 찍어요: npm run test:visual:save
// - 기준 사진은 컴퓨터마다 따로예요 (글꼴 그리는 방식이 달라요) → 사용자 폴더의 repick-check/shots
import { SCREENS, expect, test } from "./help.mjs";

for (const [name, open] of Object.entries(SCREENS))
  test(`${name}: 모습이 그대로예요`, async ({ page }) => {
    await open(page);
    await page.mouse.move(0, 0);
    await expect(page).toHaveScreenshot(`${name}.png`);
  });
