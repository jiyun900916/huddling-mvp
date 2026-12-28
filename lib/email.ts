// ✉️ 이메일 흔한 오타 (D350). 모양 확인은 lib/types.ts의 isEmail. 가입한 주소인지는 여기서도 화면에서도 말하지 않아요

// 바른 주소를 치는 도중에 지나가는 모양(naver.co, gmail.co)은 넣지 않아요. 넣으면 다 치기 전에 물어봐요
const TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gmal.com": "gmail.com", "gnail.com": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com", "gmail.net": "gmail.com",
  "naver.con": "naver.com", "naver.cm": "naver.com", "naver.net": "naver.com", "never.com": "naver.com", "naver.om": "naver.com", "navar.com": "naver.com",
  "hanmail.com": "hanmail.net", "hanmial.net": "hanmail.net", "daum.com": "daum.net", "kakao.con": "kakao.com", "kako.com": "kakao.com",
  "nate.con": "nate.com", "outlook.con": "outlook.com", "icloud.con": "icloud.com", "icoud.com": "icloud.com",
};
/** 흔한 오타면 고친 주소, 아니면 null */
export function fixEmail(v: string): string | null {
  const s = v.trim();
  const at = s.lastIndexOf("@");
  const right = at > 0 ? TYPOS[s.slice(at + 1).toLowerCase()] : undefined;
  return right ? s.slice(0, at + 1) + right : null;
}

export const isGoodPassword = (v: string) => v.length >= 10 && /[a-z]/i.test(v) && /\d/.test(v);
