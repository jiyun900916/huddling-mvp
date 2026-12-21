// ⚠️ 자동으로 만든 파일이에요 — 직접 고치지 말고 public/decor/ 의 SVG를 고친 뒤 `npm run decor`
// (scripts/build-decor.mjs, D295)
export const DECOR_ART: Record<string, { w: number; h: number; body: string }> = {
  "tape/corner": {
    "w": 48,
    "h": 16,
    "body": "<rect width=\"48\" height=\"16\" fill=\"currentColor\" fill-opacity=\"0.72\"/>"
  },
  "tape/straight": {
    "w": 64,
    "h": 20,
    "body": "<rect width=\"64\" height=\"20\" fill=\"currentColor\" fill-opacity=\"0.72\"/>"
  },
  "masking-tape/zigzag-check": {
    "w": 64,
    "h": 20,
    "body": "<defs><pattern id=\"check\" width=\"8\" height=\"8\" patternUnits=\"userSpaceOnUse\" x=\"1\" y=\"1\"><rect width=\"8\" height=\"3.2\" fill=\"#fff\" fill-opacity=\"0.42\"/><rect width=\"3.2\" height=\"8\" fill=\"#fff\" fill-opacity=\"0.42\"/></pattern></defs><path d=\"M4 0H60L64 3.33 60 6.67 64 10 60 13.33 64 16.67 60 20H4L0 16.67 4 13.33 0 10 4 6.67 0 3.33Z\" fill=\"currentColor\" fill-opacity=\"0.78\"/><path d=\"M4 0H60L64 3.33 60 6.67 64 10 60 13.33 64 16.67 60 20H4L0 16.67 4 13.33 0 10 4 6.67 0 3.33Z\" fill=\"url(#check)\"/>"
  },
  "masking-tape/zigzag-stripe-diagonal": {
    "w": 64,
    "h": 20,
    "body": "<defs><pattern id=\"stripe\" width=\"6\" height=\"6\" patternUnits=\"userSpaceOnUse\" patternTransform=\"rotate(45)\"><rect width=\"2.6\" height=\"6\" fill=\"#fff\" fill-opacity=\"0.6\"/></pattern></defs><path d=\"M4 0H60L64 3.33 60 6.67 64 10 60 13.33 64 16.67 60 20H4L0 16.67 4 13.33 0 10 4 6.67 0 3.33Z\" fill=\"currentColor\" fill-opacity=\"0.78\"/><path d=\"M4 0H60L64 3.33 60 6.67 64 10 60 13.33 64 16.67 60 20H4L0 16.67 4 13.33 0 10 4 6.67 0 3.33Z\" fill=\"url(#stripe)\"/>"
  },
  "sticker/circle-dot": {
    "w": 28,
    "h": 28,
    "body": "<circle cx=\"14\" cy=\"14\" r=\"10\" fill=\"currentColor\" stroke=\"#fff\" stroke-width=\"2.2\"/><circle cx=\"14\" cy=\"14\" r=\"5\" fill=\"none\" stroke=\"#fff\" stroke-opacity=\"0.75\" stroke-width=\"1.4\"/>"
  },
  "sticker/heart": {
    "w": 28,
    "h": 28,
    "body": "<path d=\"M14 23.5S4 17.4 4 10.6C4 7.5 6.3 5 9.2 5c2 0 3.7 1.1 4.8 2.8C15.1 6.1 16.8 5 18.8 5 21.7 5 24 7.5 24 10.6c0 6.8-10 12.9-10 12.9z\" fill=\"currentColor\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M8.2 9.2c.4-1 1.2-1.6 2.2-1.7\" stroke=\"#fff\" stroke-opacity=\"0.7\" stroke-width=\"1.2\" stroke-linecap=\"round\" fill=\"none\"/>"
  },
  "sticker/star": {
    "w": 28,
    "h": 28,
    "body": "<path d=\"M14 3.2l3.1 6.6 7.2.9-5.3 5 1.4 7.1L14 19.3l-6.4 3.5L9 15.7l-5.3-5 7.2-.9z\" fill=\"currentColor\" stroke=\"#fff\" stroke-width=\"2.2\" stroke-linejoin=\"round\"/><path d=\"M14 7.5l1.6 3.4\" stroke=\"#fff\" stroke-opacity=\"0.7\" stroke-width=\"1.2\" stroke-linecap=\"round\" fill=\"none\"/>"
  },
  "ribbon/banner-v-cut": {
    "w": 72,
    "h": 16,
    "body": "<path d=\"M0 0H72L66 8 72 16H0L6 8Z\" fill=\"currentColor\" fill-opacity=\"0.92\"/><path d=\"M7 3.2H65M7 12.8H65\" stroke=\"#fff\" stroke-opacity=\"0.75\" stroke-width=\"0.9\" stroke-dasharray=\"2.4 1.8\" fill=\"none\"/>"
  },
  "ribbon/bow": {
    "w": 40,
    "h": 26,
    "body": "<path d=\"M18 13L12.5 24.5 15.6 23.4 17.6 25.6 20.5 14Z\" fill=\"currentColor\"/><path d=\"M22 13L27.5 24.5 24.4 23.4 22.4 25.6 19.5 14Z\" fill=\"currentColor\"/><path d=\"M20 11.5C15 3 3.5 2.5 3.5 9.5 3.5 16 14 16 20 12.5Z\" fill=\"currentColor\"/><path d=\"M20 11.5C25 3 36.5 2.5 36.5 9.5 36.5 16 26 16 20 12.5Z\" fill=\"currentColor\"/><path d=\"M20 11.5C15 3 3.5 2.5 3.5 9.5 3.5 16 14 16 20 12.5ZM20 11.5C25 3 36.5 2.5 36.5 9.5 36.5 16 26 16 20 12.5Z\" fill=\"none\" stroke=\"#000\" stroke-opacity=\"0.12\" stroke-width=\"0.8\"/><rect x=\"16.8\" y=\"8\" width=\"6.4\" height=\"8\" rx=\"2.4\" fill=\"currentColor\" stroke=\"#000\" stroke-opacity=\"0.14\" stroke-width=\"0.8\"/>"
  }
};
