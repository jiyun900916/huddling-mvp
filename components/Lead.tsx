// ↩️ 글 앞 아이콘 (D225): 부모에 className="hang"을 주면, 글이 두 줄이 돼도 둘째 줄이 글 첫 글자에 맞춰요
// 아이콘 뒤에 띄어쓰기를 따로 넣지 않아요 (칸 너비 1.5em 안에 간격이 들어 있어요)
import Icon, { type IconName } from "./Icon";

export default function Lead({ icon }: { icon: IconName }) {
  return (
    <span className="hang-i" aria-hidden>
      <Icon name={icon} />
    </span>
  );
}
