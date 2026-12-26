# 🧭 사파리 엔진(WebKitGTK) 검사 — 리눅스 · 클라우드에서 (2026-12-26). 윈도우 · 맥은 tests/browser/run.mjs safari iphone
# 준비: apt-get install -y webkit2gtk-driver libwebkit2gtk-4.1-0 gir1.2-webkit2-4.1 python3-gi xvfb · pip install selenium pillow
# 실행: SITE=http://localhost:3200 xvfb-run -a -s "-screen 0 1600x1200x24" python3 tests/browser/webkit/check.py iphone   (또는 safari)
# - Playwright 엔진을 못 받는 곳에서 써요. 매번 새 저장소로 열어서 내 자료는 건드리지 않아요
# - 진짜 아이폰은 아니에요: 엔진 · 화면 크기 · 손가락 신호까지만. 키보드가 올라올 때, 노치, 실제 터치 느낌은 기기에서 봐야 해요
import sys,time,os,re,tempfile
from selenium import webdriver
from selenium.webdriver.webkitgtk.options import Options
from selenium.webdriver.webkitgtk.service import Service
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.common.action_chains import ActionChains
name=sys.argv[1];W,H=(390,844) if name=='iphone' else (1280,800)
S=os.environ.get('SITE','http://localhost:3000').rstrip('/');HERE=os.path.dirname(os.path.abspath(__file__));out=os.path.join(tempfile.gettempdir(),'repick-webkit',name);os.makedirs(out,exist_ok=True)
o=Options();o.binary_location=os.path.join(HERE,'browser.py')
os.environ.update(W=str(W),H=str(H),WKDIR=tempfile.mkdtemp(prefix='repick-wk-'))
if name=='iphone': os.environ['UA']='Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'
d=webdriver.WebKitGTK(options=o,service=Service('/usr/bin/WebKitWebDriver'))
d.set_script_timeout(20)
js=d.execute_script;ok=[];bad=[]
def fit():
  iw,ih=js('return [innerWidth,innerHeight]')
  if (iw,ih)!=(W,H): r=d.get_window_size();d.set_window_size(r['width']+W-iw,r['height']+H-ih);time.sleep(.4)
def go(u,w=2.5):
  d.get(S+u);js("window.__e=window.__e||[];addEventListener('error',e=>__e.push(e.message));addEventListener('unhandledrejection',e=>__e.push(String(e.reason)))");time.sleep(w)
def shot(n): d.save_screenshot(f'{out}/{n}.png')
ONLY=sys.argv[2] if len(sys.argv)>2 else ''
def step(n,f):
  if ONLY and '홈이' not in n and not re.search(ONLY,n): return
  try: r=f(); ok.append(n);print('✅',n,r if r is not None else '')
  except Exception as e: bad.append(n);print('❌',n,str(e).split('\n')[0][:220]);shot('fail-'+str(len(bad)))
def must(c,m=''): assert c,m
vis="const V=e=>e.checkVisibility()&&e.getBoundingClientRect().width>0;const N=e=>(e.getAttribute('aria-label')||e.textContent||'').trim();"
def btn(rx,last=False,sel='button,a,[role=tab],[role=menuitem]'):
  for _ in range(24):
    e=js(vis+"const r=new RegExp(arguments[0]);const l=[...document.querySelectorAll(arguments[1])].filter(e=>V(e)&&r.test(N(e)));return l.length?l[arguments[2]?l.length-1:0]:null",rx,sel,last)
    if e: return e
    time.sleep(.25)
  raise AssertionError('버튼이 없어요: '+rx)
def tap(rx,**k): e=btn(rx,**k);js("arguments[0].scrollIntoView({block:'center'})",e);time.sleep(.15);e.click();time.sleep(.6)
def noerr(): e=js('return (window.__e||[]).filter(x=>!/ResizeObserver/.test(x))');must(not e,str(e)[:200])
def wide(): r=js('return document.documentElement.scrollWidth-document.documentElement.clientWidth');must(r<=1,f'옆으로 {r}px 밀려요')
d.get(S+'/');js("localStorage.setItem('repick:film-intro','done');localStorage.setItem('repick:tool-guide','seen')");fit();print(js('return [innerWidth,innerHeight,navigator.userAgent]'))
def home():
  go('/',4)
  if js(vis+"return !![...document.querySelectorAll('button')].find(e=>V(e)&&N(e)==='도움말 닫기')"): shot('00-guide');tap('^도움말 닫기$')
  shot('01-home');wide();noerr()
step('홈이 열려요',home)
def bleed():
  js("[...document.querySelectorAll('.full-bleed-info')][0].scrollIntoView()");time.sleep(.8);shot('02-bleed')
  from PIL import Image
  i=Image.open(f'{out}/02-bleed.png').convert('RGB');k=i.width/W;y=int(20*k);x0=0 if name=='iphone' else 250
  c=[i.getpixel((int(x*k),y)) for x in (x0+4,x0+30,W-14)];must(all(p==(242,248,255) for p in c),str(c));wide();return c
step('소개 구역 바탕이 화면 끝까지 닿아요',bleed)
def bars():
  g="document.querySelector('[data-plan-bar]')";cl=lambda:js("return [...document.querySelectorAll('[data-plan-bar]')].map(e=>getComputedStyle(e).clipPath)")
  a=cl();js(f"{g}.closest('.grid').scrollIntoView({{block:'center'}})");time.sleep(1.5);m=cl();shot('02-bars-mid');time.sleep(4.2);e=cl();shot('03-bars-end')
  h=lambda c:sum('100%' in x for x in c);must(h(a)==6 and 0<h(m)<6 and h(e)==0,f'{a[:1]} {h(a)} {h(m)} {h(e)}')
  row=js("return [...document.querySelectorAll('[data-plan-bar]')][1].closest('button')")
  if name=='safari': ActionChains(d).move_to_element(row).perform()
  else: js("arguments[0].dispatchEvent(new PointerEvent('click',{bubbles:true,pointerType:'touch'}))",row)
  n=js("return [...document.querySelectorAll('[data-plan-bar]')].map(e=>e.getAnimations().length)");must(sum(n)>=1 and n[1]>=1,str(n));return f'중간 {6-h(m)}개 그려짐, 반응 {n}'
step('홈 일정 막대: 순서대로 그려지고 그 줄만 다시 움직여요',bars)
def after():
  js("[...document.querySelectorAll('h2')].find(e=>e.textContent.includes('전과 후')).parentElement.lastElementChild.lastElementChild.scrollIntoView({block:'center'})");time.sleep(1.8);shot('04-after')
  r=js("return [...document.querySelectorAll('[aria-label^=\"모루 커피 리뉴얼 프로젝트\"] img')].map(e=>[getComputedStyle(e).opacity,e.naturalWidth,Math.round(e.getBoundingClientRect().height)])");must(len(r)==5 and all(x[0]=='1' and x[1]>0 and x[2]>30 for x in r),str(r))
step("'후' 카드 사진이 다 보여요",after)
U=[None]
def sample():
  go('/?sample=moru',4)
  for _ in range(40):
    if '/drawer/' in js('return location.pathname'): break
    time.sleep(.5)
  time.sleep(2.5);U[0]=js('return location.pathname');must('/drawer/' in U[0],U[0]);shot('05-project');wide();noerr()
  n=js("return [...document.querySelectorAll('main img')].filter(e=>e.complete&&e.naturalWidth===0).length");must(n==0,f'깨진 그림 {n}')
  if name=='iphone':
    r=js("return getComputedStyle(document.querySelector('[data-remote]')).display");must(r=='none','R이 보여요')
    tap('^더 보기$',last=True);shot('06-more');must(js(vis+"return [...document.querySelectorAll('[role=menuitem]')].filter(V).map(N)")[0]=='맨 위로');d.find_element(By.TAG_NAME,'body').send_keys(Keys.ESCAPE)
step('예시 프로젝트가 열려요',sample)
def view():
  e=btn('크게 보기',sel='button');js("arguments[0].scrollIntoView({block:'center'})",e);time.sleep(.3);e.click();time.sleep(1.8);shot('07-viewer');must(js(vis+"return [...document.querySelectorAll('[role=toolbar][aria-label=배율]')].some(V)"),'크게 보기 막대가 없어요');noerr();d.find_element(By.TAG_NAME,'body').send_keys(Keys.ESCAPE)
step('자료를 크게 봐요',view)
def board():
  go(U[0]+'?view=board',5);shot('08-board');wide()
  r=js("const l=[...document.querySelectorAll('button')].find(e=>e.textContent.includes('▤')).getBoundingClientRect(),t=[...document.querySelectorAll('*')].find(x=>x.children.length<2&&x.textContent.startsWith('⌗')&&x.checkVisibility()).getBoundingClientRect();return [Math.round(l.bottom),Math.round(t.top),document.querySelectorAll('[data-board-item]').length]");must(r[1]>=r[0],'이름표가 가려져요 '+str(r));must(r[2]>5)
  tap('^편집하기$');shot('09-board-edit')
  c=js("const b=[...document.querySelectorAll('button:disabled')].find(e=>/되돌/.test(e.getAttribute('aria-label')||''));const s=getComputedStyle(b);return [s.backgroundColor,s.color,s.opacity,b.title]");must(c[0]=='rgb(232, 235, 240)' and c[1]=='rgb(98, 107, 120)',str(c));noerr();return c
step('보드가 열리고 비활성 도구가 실버예요',board)
def move():
  n=js("return document.querySelectorAll('[data-board-item]').length")
  if name=='iphone': js('scrollTo(0,330)');time.sleep(.5)
  it=js("const v=document.querySelector('[role=region][aria-label=\"보드\"]').getBoundingClientRect();return [...document.querySelectorAll('[data-board-type=pick]')].find(e=>{const r=e.getBoundingClientRect();return r.top>v.top+60&&r.bottom<Math.min(innerHeight,v.bottom)-110&&r.left>v.left&&r.right<v.right})")
  must(it is not None,'옮길 자료가 화면에 없어요');a=js('const r=arguments[0].getBoundingClientRect();return [r.x,r.y]',it)
  from selenium.webdriver.common.actions.action_builder import ActionBuilder
  from selenium.webdriver.common.actions.pointer_input import PointerInput
  r=js('const r=arguments[0].getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]',it)
  def drag(kind,hold):
    ab=ActionBuilder(d,mouse=PointerInput(kind,'p'),duration=60);p=ab.pointer_action;p.move_to_location(int(r[0]),int(r[1])).pointer_down();p.pause(hold)
    for x,y in((8,3),(20,8),(32,12),(40,14)): p.move_to_location(int(r[0]+x),int(r[1]+y))
    p.pointer_up();ab.perform()
  if name=='iphone':
    print('  맨 위:',js("const e=document.elementFromPoint(arguments[0],arguments[1]);return e&&(e.closest('[data-board-item]')===arguments[2]||arguments[2].contains(e))",r[0],r[1],it));d.execute_async_script('''const [el,x,y,done]=arguments;const f=(t,o,i,j)=>o.dispatchEvent(new PointerEvent(t,{bubbles:true,cancelable:true,composed:true,pointerId:7,pointerType:"touch",isPrimary:true,button:t==="pointermove"?-1:0,buttons:t==="pointerup"?0:1,clientX:i,clientY:j}));
      const o=document.elementFromPoint(x,y);const cap=Element.prototype.setPointerCapture;Element.prototype.setPointerCapture=function(){};f("pointerdown",o,x,y);
      setTimeout(()=>{let k=0;const T=setInterval(()=>{k++;f("pointermove",o,x+k*8,y+k*3);if(k===5){clearInterval(T);f("pointerup",o,x+40,y+15);Element.prototype.setPointerCapture=cap;setTimeout(done,500)}},60)},700)''',it,r[0],r[1])
  else: drag('mouse',.05)
  time.sleep(1.2);b=js('const r=arguments[0].getBoundingClientRect();return [r.x,r.y]',it);shot('10-board-move');must(abs(b[0]-a[0])>15,f'{a} → {b}')
  u=btn('^되돌리기 \\(Ctrl|^되돌리기');must(u.is_enabled(),'되돌리기가 안 켜져요');u.click();time.sleep(.8);c=js('const r=arguments[0].getBoundingClientRect();return [r.x,r.y]',it);must(abs(c[0]-a[0])<4,f'되돌리기 {c}');noerr()
step('보드에서 자료를 옮기고 되돌려요',move)
def plan():
  go(U[0]+'?view=plan',3.5);shot('11-plan');wide();tap('일정 추가',sel='button');i=btn('^새 일정 이름$',sel='input');i.send_keys('포장 테스트');i.send_keys(Keys.ENTER);time.sleep(.12)
  r=js("return [...document.querySelectorAll('.bar-draw')].map(e=>[getComputedStyle(e).animationName,getComputedStyle(e).clipPath])");time.sleep(1);shot('12-plan-new');must(r and r[0][0]=='bar-draw',str(r));time.sleep(1);go(U[0]+'?view=plan',3.5);must(js("return !!document.querySelector('[role=button][aria-label^=\"포장 테스트\"]')"),'새로고침 뒤 일정이 없어요');noerr();return r
step('일정을 추가하면 그려지고 새로고침해도 남아요',plan)
def save():
  go('/?new=1',3);i=js("return document.querySelector('[role=dialog] input:not([type=file])')");must(i is not None,'이름 칸이 없어요');b=btn('^만들기$',sel='button');must(not b.is_enabled(),'빈 이름인데 켜져요');shot('13-new-off');i.send_keys('사파리 검사');time.sleep(.3);shot('14-new-on');btn('^만들기$',sel='button').click();time.sleep(3);u=js('return location.pathname');must('/drawer/' in u,u)
  go(u,3);(tap('^담기$',last=True) if name=='iphone' else None);f=js("const l=[...document.querySelectorAll('input[type=file]')].filter(e=>e.id!=='nav-image'&&e.id!=='nav-doc');return l.find(e=>e.closest('[role=dialog]'))||l.find(e=>/image/.test(e.accept))||l[0]");must(f is not None)
  js("arguments[0].hidden=false;arguments[0].style.cssText='display:block;opacity:1;position:fixed;top:0;left:0;width:60px;height:30px;z-index:9999'",f);f.send_keys(os.path.join(HERE,'../../../public/about/images/moru.webp'));time.sleep(4);shot('15-upload')
  for t in ['프로젝트에 저장','담기','저장','시안','레퍼런스']:
    x=js(vis+"return [...document.querySelectorAll('[role=dialog] button')].filter(e=>V(e)&&!e.disabled&&new RegExp('^'+arguments[0]).test(N(e)))[0]||null",t)
    if x: x.click();time.sleep(2);break
  go(u,4);shot('16-saved');n=js("return [...document.querySelectorAll('main button img,main a img')].filter(e=>e.naturalWidth>0).length");must(n>=1,'올린 사진이 안 보여요');noerr();return f'사진 {n}장'
step('프로젝트를 만들고 사진을 올려 새로고침해도 남아요',save)
def search():
  go('/',4);i=js("return document.querySelector('[data-bigbox] input')")
  if not i: go('/?find=1',4);i=js("return document.querySelector('[data-bigbox] input')")
  must(i is not None,'검색창이 없어요');i.click();i.clear();i.send_keys('로고');time.sleep(2);shot('17-search');must(js("return /로고.*\\d+개|\\d+개/.test(document.querySelector('main').innerText)"));noerr()
step('한글로 찾아요',search)
def about(): go('/about',2.5);shot('18-about');wide();noerr()
step('소개 페이지',about)
def design():
  go('/design',2.5);e=d.find_element(By.ID,'off');js("arguments[0].scrollIntoView()",e);time.sleep(.5);shot('19-off')
  r=js("const s=x=>{const c=getComputedStyle(document.querySelector(x));return [c.backgroundColor,c.webkitTextFillColor,c.opacity]};return [s('#off input:disabled'),s('#off input[readonly]')]");must(r[0][0]=='rgb(232, 235, 240)' and r[0][2]=='1' and r[1][0]=='rgb(248, 249, 251)',str(r));wide();return r
step('비활성 · 읽기 전용 칸',design)
print(f'\n{name}: {len(ok)}개 통과 · {len(bad)}개 안 됨 {bad} · 화면 사진 {out}');sys.stdout.flush()
os.kill(int(open(os.environ['WKDIR']+'/pid').read()),9);d.service.process.kill();os._exit(1 if bad else 0) # 직접 만든 창이라 quit이 안 끝나요
