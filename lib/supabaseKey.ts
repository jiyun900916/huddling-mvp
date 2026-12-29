// 공개해도 되는 값이에요 (publishable key). 무엇을 할 수 있는지는 Supabase의 보안 정책(RLS)이 정해요.
// 비밀 키(service role)는 쓰지 않고, 코드에도 두지 않아요. 검사할 때는 환경 변수로 흉내 서버를 넣어요.
export const SUPABASE_URL = process.env.SUPABASE_URL || "https://xyblefkwckvaekxzwqat.supabase.co";
export const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "sb_publishable_tiDsrPDiId_h2VwoLoaHGg_84rO-4Z5";
