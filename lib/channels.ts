// 🔗 어느 채널에서 왔는지 (D399). 홍보 링크의 utm_source가 여기 있는 이름일 때만 세고, 주소의 다른 글은 보내지 않아요.
// 새 채널에 올리면 여기에 한 줄 더해요. 링크 만드는 법: ?utm_source=threads&utm_medium=social&utm_campaign=...

const CHANNELS = {
  threads: "스레드",
  instagram: "인스타그램",
  linkedin: "링크드인",
  youtube: "유튜브",
  kakaotalk: "카카오톡",
  discord: "디스코드",
} as const;
export type Channel = (typeof CHANNELS)[keyof typeof CHANNELS];

export const CHANNEL_NAMES: readonly string[] = Object.values(CHANNELS);

export function channelOf(url: string): Channel | null {
  try {
    const s = new URL(url).searchParams.get("utm_source")?.trim().toLowerCase() ?? "";
    return Object.hasOwn(CHANNELS, s) ? CHANNELS[s as keyof typeof CHANNELS] : null;
  } catch {
    return null;
  }
}

/** 이 페이지를 처음 연 주소. 따라 하기가 주소를 바로 바꿔서, 지금 주소 대신 브라우저가 적어 둔 것을 봐요 */
export const cameFrom = () => channelOf(performance.getEntriesByType("navigation")[0]?.name ?? window.location.href);
