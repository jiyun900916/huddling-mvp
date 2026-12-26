#!/usr/bin/python3.12
# 보통 창(저장이 되는) WebKit 검사용 브라우저. 크기는 W · H 환경 변수
import gi,os,sys,tempfile
gi.require_version('Gtk','3.0');gi.require_version('WebKit2','4.1')
from gi.repository import Gtk,WebKit2,GObject
d=os.environ.get('WKDIR') or tempfile.mkdtemp()
m=WebKit2.WebsiteDataManager(base_data_directory=d+'/data',base_cache_directory=d+'/cache')
c=WebKit2.WebContext(website_data_manager=m);c.set_automation_allowed(True)
W,H=int(os.environ.get('W','1280')),int(os.environ.get('H','800'))
def make(s):
    v=GObject.new(WebKit2.WebView,web_context=c,is_controlled_by_automation=True)
    t=v.get_settings()
    if os.environ.get('UA'): t.set_user_agent(os.environ['UA'])
    w=Gtk.Window();w.set_decorated(False);w.set_default_size(W,H);w.add(v);w.show_all();w.resize(W,H);return v
def on(c_,s):
    i=WebKit2.ApplicationInfo();i.set_name('MiniBrowser');i.set_version(1,0,0);s.set_application_info(i);s.connect('create-web-view',make)
open(d+'/pid','w').write(str(os.getpid()))
c.connect('automation-started',on);Gtk.main()
