import sys,re
D=sys.argv[1]; ROOT=sys.argv[2]
N='#19212D'
def face(x,y,s=1,g=9,mouth='smile'):
    m={'smile':f'<path d="M{x-4*s} {y+5*s}q{4*s} {4.5*s} {8*s} 0" fill="none" stroke="{N}" stroke-width="{2.2*s}" stroke-linecap="round"/>',
       'o':f'<ellipse cx="{x}" cy="{y+7*s}" rx="{2.4*s}" ry="{3*s}" fill="{N}"/>',
       'flat':f'<path d="M{x-3*s} {y+7*s}h{6*s}" stroke="{N}" stroke-width="{2.2*s}" stroke-linecap="round"/>',
       'cat':f'<path d="M{x-5*s} {y+5*s}q{2.5*s} {4*s} {5*s} 0q{2.5*s} {4*s} {5*s} 0" fill="none" stroke="{N}" stroke-width="{2*s}" stroke-linecap="round" stroke-linejoin="round"/>'}[mouth]
    return f'<circle cx="{x-g*s}" cy="{y}" r="{2.7*s}" fill="{N}"/><circle cx="{x+g*s}" cy="{y}" r="{2.7*s}" fill="{N}"/>{m}<ellipse cx="{x-(g+6)*s}" cy="{y+6*s}" rx="{3.4*s}" ry="{2.2*s}" fill="#FF8E7A" opacity=".55"/><ellipse cx="{x+(g+6)*s}" cy="{y+6*s}" rx="{3.4*s}" ry="{2.2*s}" fill="#FF8E7A" opacity=".55"/>'
C={
'쪽지':('#DFEEFF','<path d="M27 26q0-4 4-4h38q4 0 4 4v34L59 76H31q-4 0-4-4z" fill="#FFD84D"/><path d="M73 60H63q-4 0-4 4v12z" fill="#E8B91C"/>'+face(49,46)),
'연필':('#F4EBFF','<g transform="rotate(12 50 50)"><path d="M36 38 50 14l14 24z" fill="#F6DDBB"/><path d="M45.4 22 50 14l4.6 8q-4.600 3-9.200 0z" fill="#303A4D"/><path d="M36 38q3.500 4 7 0 3.500 4 7 0 3.500 4 7 0 3.500 4 7 0v36H36z" fill="#7FB0EE"/><path d="M36 71h28v5H36z" fill="#DCE1E8"/><path d="M36 76h28v4q0 6-6 6H42q-6 0-6-6z" fill="#FF9F8A"/>'+face(50,52,.9,7)+'</g>'),
'커피':('#FFEDE1','<path d="M30 34h40l-4.500 40q-.6 5-5.600 5H40q-5 0-5.600-5z" fill="#fff"/><path d="M32 50h36l-2 17H34z" fill="#C98A5A"/><path d="M27 27q0-3 3-3h40q3 0 3 3v7H27z" fill="#303A4D"/><path d="M33 18h34l2 6H31z" fill="#4B5563"/>'+face(50,55,.9,8)),
'폴더':('#FFF4C7','<path d="M22 32q0-5 5-5h14l6 7h26q5 0 5 5v32q0 5-5 5H27q-5 0-5-5z" fill="#2F6FD4"/><path d="M31 31h38v16H31z" fill="#fff"/><path d="M22 44q0-4 4-4h48q4 0 4 4v27q0 5-5 5H27q-5 0-5-5z" fill="#7FB0EE"/>'+face(50,55,1,10,'cat')),
'필름통':('#DCFFF1','<path d="M44 16h12v8H44z" fill="#4B5563"/><path d="M29 24q0-3 3-3h36q3 0 3 3v5H29z" fill="#303A4D"/><path d="M32 29h36v43H32z" fill="#F57C4A"/><path d="M29 72h42v4q0 4-4 4H33q-4 0-4-4z" fill="#303A4D"/><path d="M68 38h15v30H68z" fill="#5B4A44"/><path d="M71 41h3v3h-3zM77 41h3v3h-3zM71 62h3v3h-3zM77 62h3v3h-3z" fill="#fff"/>'+face(50,47,.95,8,'o')),
'새싹':('#E7F2FF','<path d="M50 48V33" stroke="#2E9E6B" stroke-width="4" stroke-linecap="round"/><path d="M50 35Q48 19 29 20q1 17 21 15z" fill="#4CC38A"/><path d="M50 31q2-14 19-14 0 15-19 14z" fill="#2E9E6B"/><path d="M29 46h42q3 0 3 3v5H26v-5q0-3 3-3z" fill="#D9793F"/><path d="M30 54h40l-4 23q-.6 4-4.600 4H38.600q-4 0-4.600-4z" fill="#F29A63"/>'+face(50,62,.9,8)),
'지우개':('#FFE9F5','<g transform="rotate(-10 50 50)"><rect x="29" y="24" width="42" height="54" rx="9" fill="#fff"/><path d="M29 48h42v21q0 9-9 9H38q-9 0-9-9z" fill="#6841B7"/><path d="M29 48h42v4H29z" fill="#C4B5FD"/>'+face(50,34,.9,8,'flat')+'</g>'),
'물감':('#F3EFFF','<path d="M50 16q24 27 24 43a24 24 0 0 1-48 0q0-16 24-43z" fill="#F58BB6"/><path d="M36 56q1-9 6-16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>'+face(51,58,1,9)),
}
def av(k,s,bg=None):
    b,p=C[k];return f'<svg viewBox="0 0 100 100" width="{s}" height="{s}" style="border-radius:50%;display:block;background:{bg or b}">{p}</svg>'
P={'팔레트':"M12 3.5a8.5 8.5 0 1 0 0 17c1.5 0 2-1 1.5-2.2-.6-1.5.3-2.8 2-2.8h2c2 0 3-1.3 3-3.5 0-4.7-3.800-8.500-8.500-8.500zM8 11v.01M11 7.500v.01M15.500 8.500v.01",'카메라':"M3.500 7.500h4L9.500 5h5l2 2.500h4v12h-17zM12 10a3.300 3.300 0 1 0 0 6.600 3.300 3.300 0 0 0 0-6.600z",'전구':"M9 17.500h6M10 20.500h4M9 17.500c0-2.500-3-3.500-3-7.500a6 6 0 0 1 12 0c0 4-3 5-3 7.500",'사진':"M4 4.500h16v15H4zM4 16l4.500-4.500 4 4L15 13l5 4.500M15.500 8.500v.01",'도형':"M4 4h7v7H4zM16.500 4a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM7.500 13.500l4 7h-8zM13.500 13.500h6.500V20h-6.500z",'글자':"M5 7V4.500h14V7M12 4.500v15M9 19.500h6",'마술봉':"M4.500 19.500 14 10M16.500 3.500v3M16.500 12v2.500M11.500 8h2M19 8h2M13.500 5l1 1M19.500 5l-1 1M19.500 11.500l-1-1",'선물':"M4 8h16v4H4zM5.500 12v8.500h13V12M12 8v12.500M12 8C9 8 7 6.500 8 4.800S11.500 4.500 12 8c.5-3.500 3-4.900 4-3.200S15 8 12 8z"}
def ic(k,s,bg='#DFEEFF',c='#245DB5'):return f'<span class="av" style="width:{s}px;height:{s}px;background:{bg};color:{c}"><svg viewBox="0 0 24 24" width="{s*.5}" height="{s*.5}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="{P[k]}"/></svg></span>'
logo=f'<img src="{ROOT}/public/brand/repick-horizontal.svg" height="24">'
bgs=['#DFEEFF','#F4EBFF','#FFEDE1','#FFF4C7','#DCFFF1','#FFE9F5','#F0F3F7']
def tabs(i):return '<div class="seg">'+''.join(f'<span class="{"on" if n==i else ""}">{t}</span>' for n,t in enumerate(['캐릭터','아이콘','사진']))+'</div>'
def pal(on):return '<p class="lb">바탕색</p><div class="pal">'+''.join(f'<i class="{"on" if n==on else ""}" style="background:{c}"></i>' for n,c in enumerate(bgs))+'</div>'
def grid(items,on):return '<div class="g4">'+''.join(f'<span class="cell {"on" if n==on else ""}">{x}</span>' for n,x in enumerate(items))+'</div>'
def ph(t,b,foot=''):return f'<div><p class="cap">{t}</p><div class="ph"><div class="bar">{logo}</div><div class="in">{b}</div>{foot}</div></div>'
foot='<div class="foot"><span class="btn t">취소</span><span class="btn m">저장</span></div>'
ks=list(C)
s1=ph('1. 내 프로필',f'<h1>내 프로필</h1><div class="me">{av("필름통",112)}<span class="btn s sm">그림 바꾸기</span></div><p class="lb">이름</p><div class="i">민지</div><p class="h">공유한 링크에 보여요.</p><p class="lb">로그인</p><div class="i ro">Google 계정</div>')
s2=ph('2. 캐릭터',f'<h1>프로필 그림</h1><div class="big">{av("필름통",120)}</div>{tabs(0)}{grid([av(k,66) for k in ks],4)}{pal(4)}',foot)
s3=ph('3. 아이콘',f'<h1>프로필 그림</h1><div class="big">{ic("카메라",120,"#F4EBFF","#6841B7")}</div>{tabs(1)}{grid([ic(k,66,"#F4EBFF","#6841B7") for k in P],1)}{pal(1)}',foot)
s4=ph('4. 사진',f'<h1>프로필 그림</h1><div class="crop"><img src="{ROOT}/public/samples/moru/04.webp"><b></b></div>{tabs(2)}<p class="lb">크기</p><div class="sl"><i></i></div><p class="h" style="margin-top:14px">사진을 끌어서 자리를 맞춰요.</p><div class="two"><span class="btn s">다른 사진</span><span class="btn s">내 자료에서</span></div>',foot)
css='''@font-face{font-family:P;src:url(%s/public/about/fonts/PretendardVariable.woff2);font-weight:100 900}*{box-sizing:border-box;margin:0}body{font:15px/1.5 P;color:#20242C;background:#D9DFE8;padding:40px;width:1840px;word-break:keep-all}
.row{display:flex;gap:50px;align-items:flex-start}.cap{font-size:17px;font-weight:700;margin-bottom:12px}.ph{width:390px;background:#F8F9FB;border-radius:24px;overflow:hidden;box-shadow:0 10px 30px #19212d1f;min-height:700px;display:flex;flex-direction:column}.bar{height:56px;display:flex;align-items:center;padding:0 16px;background:#fff;border-bottom:1px solid #E8EBF0}.in{padding:26px 16px;flex:1}h1{font-size:24px;letter-spacing:-.03em}
.av{border-radius:50%%;display:grid;place-items:center}.me{display:flex;flex-direction:column;align-items:center;gap:14px;margin:26px 0 8px}.big{display:grid;place-items:center;margin:20px 0}.lb{font-weight:600;margin:20px 0 8px}.h{font-size:13px;color:#626D7C;margin-top:6px}.i{height:48px;border:1px solid #758090;border-radius:8px;background:#fff;padding:0 12px;display:flex;align-items:center;font-size:16px}.ro{background:#F8F9FB;border-color:#DCE1E8}
.btn{height:48px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-weight:600;font-size:16px;padding:0 20px}.m{background:#19212D;color:#fff;flex:1}.s{background:#fff;border:1px solid #DCE1E8;font-size:14px;height:44px}.t{color:#4B5563}.foot{display:flex;gap:8px;padding:12px 16px;background:#fff;border-top:1px solid #E8EBF0}
.seg{display:grid;grid-template-columns:repeat(3,1fr);background:#F0F3F7;border-radius:10px;padding:2px}.seg span{height:40px;display:grid;place-items:center;border-radius:8px;color:#4B5563;font-size:14px}.seg .on{background:#fff;color:#245DB5;font-weight:700;box-shadow:0 1px 3px #0002}
.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:16px}.cell{display:grid;place-items:center;height:82px;border-radius:14px;border:2px solid transparent}.cell.on{border-color:#2563C5;background:#fff}
.pal{display:flex;justify-content:space-between}.pal i{width:36px;height:36px;border-radius:50%%;border:1px solid #DCE1E8}.pal .on{outline:2px solid #2563C5;outline-offset:2px}
.crop{height:220px;border-radius:14px;overflow:hidden;position:relative;margin:20px 0}.crop img{width:100%%;height:100%%;object-fit:cover}.crop b{position:absolute;left:50%%;top:50%%;width:180px;height:180px;transform:translate(-50%%,-50%%);border-radius:50%%;border:2px solid #fff;box-shadow:0 0 0 400px #19212d80}
.sl{height:4px;border-radius:9px;background:#E0E8F3;position:relative;margin:16px 10px}.sl i{position:absolute;left:35%%;top:-10px;width:24px;height:24px;border-radius:50%%;background:#fff;border:2px solid #2563C5}.two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.all{background:#fff;border-radius:18px;padding:30px 40px;display:grid;grid-template-columns:repeat(8,1fr);gap:20px;text-align:center;font-weight:600}.all svg{margin:0 auto 10px}
.use{background:#fff;border-radius:18px;padding:24px 40px;display:flex;gap:70px;align-items:center}.use>div{display:flex;gap:12px;align-items:center}'''%ROOT
h=f'''<!doctype html><meta charset="utf-8"><title>리픽 프로필 그림 시안</title><style>{css}</style><div class="row">{s1}{s2}{s3}{s4}</div>
<p class="cap" style="margin-top:44px">5. 캐릭터 여덟 가지 (직접 그림)</p><div class="all">{"".join(f"<div>{av(k,150)}{k}</div>" for k in ks)}</div>
<p class="cap" style="margin-top:40px">6. 작게 보일 때</p><div class="use"><div>{av("필름통",40)}<span><b>민지</b><br><span class="h">왼쪽 메뉴 · 40px</span></span></div><div>{av("필름통",28)}<span><b>민지</b>님이 공유한 프로젝트</span></div><div>{"".join(av(k,24) for k in ks)}<span class="h">24px</span></div></div>'''
open(D+'/index.html','w',encoding='utf8').write(h)
