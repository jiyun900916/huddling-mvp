try{sessionStorage.removeItem('repick-from-about')}catch{} // 소개 페이지에 돌아오면 앱의 '돌아가기' 버튼은 지워요
const root=document.documentElement,theme=document.querySelector('#theme');
function mode(dark){
 document.querySelector('header .word img').src=dark?'/about/images/horizontal-reverse.svg':'/about/images/horizontal-primary.svg';
 root.dataset.mode=dark?'dark':'light';
 const label=dark?'라이트 모드로 보기':'다크 모드로 보기';
 theme.setAttribute('aria-label',label);theme.title=label;theme.querySelector('.mlabel').textContent=dark?'라이트 모드':'다크 모드';
}
mode(false); // 처음엔 항상 라이트 모드 (다크 모드는 버튼으로)
theme.onclick=()=>mode(root.dataset.mode!=='dark');

// 첫 화면 슬라이드: 1→2→3→4→1… 앞으로만 이어져요 (양 끝에 복사본을 두고, 복사본에 닿으면 몰래 진짜 장으로 옮겨요)
// 손가락으로 밀기 · 좌우 ‹ › · 점 · ▶/❚❚. 6초마다 다음 장 (마우스를 올리거나 누르고 있으면 잠깐 멈춰요)
const slider=document.querySelector('.slider'),track=slider.querySelector('.track'),slides=[...track.children],dots=slider.querySelector('.dots'),play=slider.querySelector('.play');
const N=slides.length;
const clone=sl=>{const c=sl.cloneNode(true);c.removeAttribute('id');c.setAttribute('aria-hidden','true');c.inert=true;return c};
track.prepend(clone(slides[N-1]));track.append(clone(slides[0])); // [4] 1 2 3 4 [1]
const W=()=>track.clientWidth,pos=()=>Math.round(track.scrollLeft/W());
const cur=()=>((pos()-1)%N+N)%N; // 지금 보이는 진짜 장 (0부터)
function jump(p){track.style.scrollSnapType='none';track.scrollLeft=p*W();track.offsetHeight;track.style.scrollSnapType=''}
jump(1);
slides.forEach((sl,i)=>{const d=document.createElement('button');d.type='button';d.setAttribute('aria-label',(i+1)+'번째 슬라이드: '+sl.querySelector('small').textContent);d.onclick=()=>{show(i);hold()};dots.appendChild(d)});
function mark(){const n=cur();[...dots.children].forEach((d,i)=>d.setAttribute('aria-current',String(i===n)))}
function show(i,smooth=true){const target=((i%N)+N)%N+1;if(!smooth)return jump(target),mark();track.scrollTo({left:target*W(),behavior:'smooth'})}
function step(d){const p=pos();if(p===0)jump(N);if(p===N+1)jump(1);track.scrollTo({left:(pos()+d)*W(),behavior:'smooth'})}
// 복사본에 멈추면 같은 그림의 진짜 장으로 몰래 옮겨요
let settle;function fix(){const p=pos();if(p===0)jump(N);else if(p===N+1)jump(1);mark()}
track.addEventListener('scroll',()=>{requestAnimationFrame(mark);clearTimeout(settle);settle=setTimeout(fix,140)},{passive:true});
if('onscrollend'in window)track.addEventListener('scrollend',fix);
slider.querySelector('.prev').onclick=()=>{step(-1);hold()};
slider.querySelector('.next').onclick=()=>{step(1);hold()};
track.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){step(1);hold();e.preventDefault()}if(e.key==='ArrowLeft'){step(-1);hold();e.preventDefault()}});
// 자동 넘김: ▶/❚❚ 버튼으로 켜고 끄기
const still=matchMedia('(prefers-reduced-motion: reduce)').matches;
let auto=!still,paused=false,until=0;const hold=()=>{until=Date.now()+12000};
function setAuto(on){auto=on;play.querySelector('span').textContent=on?'❚❚':'▶';const l=on?'자동 넘김 멈추기':'자동 넘김 다시 켜기';play.setAttribute('aria-label',l);play.title=l;play.setAttribute('aria-pressed',String(!on))}
play.onclick=()=>{setAuto(!auto);until=0};setAuto(auto);
['pointerenter','focusin','touchstart'].forEach(t=>slider.querySelector('.stage').addEventListener(t,()=>paused=true,{passive:true}));
['pointerleave','focusout'].forEach(t=>slider.querySelector('.stage').addEventListener(t,()=>paused=false));
slider.addEventListener('touchend',()=>{paused=false;hold()},{passive:true});
setInterval(()=>{if(auto&&!paused&&Date.now()>until&&!document.hidden)step(1)},6000);
addEventListener('resize',()=>jump(pos()));
function fromHash(){const i=slides.findIndex(sl=>'#'+sl.id===location.hash);if(i>=0){scrollTo({top:0});show(i,false);hold()}}
addEventListener('hashchange',fromHash);

// ↩ 앱으로 가는 링크를 누른 자리(스크롤 위치 · 슬라이드 장)를 기억했다가, 돌아오면 그 자리로
const POS='repick-about-pos';
document.addEventListener('click',e=>{const a=e.target.closest('a[href*="from="]');if(!a)return;try{sessionStorage.setItem(POS,JSON.stringify({y:scrollY,s:cur(),t:Date.now()}))}catch{}});
function restore(){
 let p=null;try{p=JSON.parse(sessionStorage.getItem(POS)||'null');sessionStorage.removeItem(POS)}catch{}
 if(!p||Date.now()-p.t>6*3600e3)return false; // 오래된 기억은 버려요
 if('scrollRestoration'in history)history.scrollRestoration='manual';
 show(p.s,false);hold();
 const go=()=>scrollTo({top:p.y,behavior:'auto'});go();requestAnimationFrame(go);addEventListener('load',go,{once:true});setTimeout(go,300);
 return true;
}
if(!restore()){addEventListener('load',fromHash);fromHash()}
addEventListener('pageshow',e=>{if(e.persisted)restore()}); // 뒤로 가기로 그대로 돌아온 경우
mark();
addEventListener('resize',()=>show(cur(),false));
let timer;
document.querySelectorAll('[data-hex]').forEach(button=>{
 button.onclick=async()=>{
  const hex=button.dataset.hex;
  try{
   await navigator.clipboard.writeText(hex);
   const toast=document.querySelector('output');
   toast.textContent=hex+' 복사됨';
   clearTimeout(timer);timer=setTimeout(()=>toast.textContent='',1800);
  }catch{prompt('색상 코드를 복사하세요',hex)}
 };
});

// 상단 고정 헤더: 내리면 반투명 + 구분선, 맨 위로 버튼
const bar=document.querySelector('#bar'),burger=document.querySelector('#burger'),totop=document.querySelector('#totop');
function onScroll(){bar.classList.toggle('scrolled',scrollY>8);totop.classList.toggle('show',scrollY>innerHeight*.8)}
addEventListener('scroll',onScroll,{passive:true});onScroll();
// 폰: ☰ 메뉴
function menu(open){bar.classList.toggle('open',open);burger.setAttribute('aria-expanded',String(open));burger.setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기');burger.textContent=open?'✕':'☰'}
burger.onclick=()=>menu(!bar.classList.contains('open'));
document.querySelectorAll('#menu a').forEach(a=>a.addEventListener('click',()=>menu(false)));
addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
document.addEventListener('click',e=>{if(!bar.contains(e.target))menu(false)});
// 사용 방법 · 활용 예시: 폰은 손가락을 대는 동안 '따라 해 보기' 글씨를 펼쳐요 (밀어서 넘기면 다시 접어요)
document.querySelectorAll('#s3 li a, #s4 a.go-card').forEach(a=>{const off=()=>a.classList.remove('press');a.addEventListener('touchstart',()=>a.classList.add('press'),{passive:true});a.addEventListener('touchmove',off,{passive:true});a.addEventListener('touchcancel',off);addEventListener('pageshow',off)});
