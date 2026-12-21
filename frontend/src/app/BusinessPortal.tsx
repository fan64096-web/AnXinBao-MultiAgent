import { lazy, Suspense, useRef, useState, type MouseEvent } from 'react';
import { Alert, Dropdown, Spin } from 'antd';
import { CloseCircleFilled, CustomerServiceOutlined, DownOutlined, FileProtectOutlined,
  HomeOutlined, LogoutOutlined, MenuOutlined, SearchOutlined, UserOutlined } from '@ant-design/icons';
import { business, errorText, saveLogin, type LoginData } from '../shared/api/businessClient';
import type { Section } from '../features/account/accountSections';
import { Brand } from '../shared/ui/Brand';
import { Catalogue } from '../features/catalog/Catalogue';
import '../styles/figtree.css';
import '../styles/businessPortal.css';
import './marketHeader.css';

const BusinessAccount = lazy(() => import('../features/account/BusinessAccount').then(m => ({ default: m.BusinessAccount })));
const LoginBox = lazy(() => import('../features/auth/LoginBox'));
const ProductFlow = lazy(() => import('../features/catalog/ProductFlow').then(m => ({ default: m.ProductFlow })));

const links = [
  { key: '/', label: '保险商城', icon: <HomeOutlined /> },
  { key: '/advisor', label: '智能顾问', icon: <CustomerServiceOutlined /> },
  { key: '/account/policies', label: '我的保单', icon: <FileProtectOutlined /> },
];

interface PortalProps {
  login: LoginData | null;
  section?: Section;
  loginFor?: string;
  navigate: (path: string, replace?: boolean) => void;
}

export function BusinessPortal({ login, section, loginFor, navigate }: PortalProps) {
  const [auth, setAuth] = useState<{path?:string; productId?:number}>();
  const protectedPage = !login && Boolean(loginFor || section);

  function openFeature(event:MouseEvent<HTMLDivElement>) {
    if (login || event.defaultPrevented || event.button!==0 || event.altKey || event.metaKey || event.shiftKey || event.ctrlKey) return;
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (!link || link.target || link.origin!==window.location.origin) return;
    if (link.pathname!=='/advisor' && link.pathname!=='/account/policies') return;
    event.preventDefault();
    setAuth({path:link.pathname+link.search+link.hash});
  }
  const [id, setId] = useState<number>();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  function openQuote(productId:number) {
    if (!login) setAuth({productId});
    else setId(productId);
  }

  async function logout() {
    setWorking(true);
    setError('');
    try {
      await business('/auth/logout', 'POST');
      saveLogin(null);
      if (section) navigate("/", true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setWorking(false);
    }
  }

  const [search,setSearch]=useState('');
  const input=useRef<HTMLInputElement>(null);
  const placeholder=login && section==='orders'?'搜索保险产品、公司或订单号':login && section?'搜索当前页面的名称或编号':'搜索保险产品、保险公司或保障内容';
  const activeLink = section ? '/account/policies' : loginFor ? window.location.pathname : '/';
  return (
    <div className="biz-shell" onClick={openFeature}>
      <header className="biz-header">
        <div className="biz-wrap">
          <Brand context="智能保险服务平台" />
          <nav aria-label="主导航">
            {links.map(link => <a key={link.key} aria-current={link.key === activeLink ? 'page' : undefined}
              href={link.key}>{link.label}{link.key==='/advisor' && <small>AI</small>}</a>)}
          </nav>
          <div className="biz-search" role="search">
            <SearchOutlined aria-hidden="true"/>
            <input ref={input} type="search" aria-label={placeholder} placeholder={placeholder}
              value={search} onChange={e=>setSearch(e.target.value)} autoComplete="off"/>
            {search && <button aria-label="清空搜索" onClick={()=>{setSearch('');input.current?.focus();}}><CloseCircleFilled/></button>}
          </div>
          <div className="biz-user">
            {login ? (
              <Dropdown trigger={['click']} disabled={working} menu={{
                items: [{key:'logout',icon:<LogoutOutlined/>,label:'退出登录'}],
                onClick: () => void logout(),
              }}>
                <button className="biz-login profile" aria-haspopup="menu">
                  <span>{login.user.display_name || login.user.username}</span><DownOutlined />
                </button>
              </Dropdown>
            ) : (
              <button className="biz-login" aria-haspopup="dialog" onClick={() => setAuth({})}><UserOutlined /> 登录 / 注册</button>
            )}
            <Dropdown trigger={['click']} menu={{
              selectedKeys: [activeLink],
              items: links.map(link => ({ ...link, label: <a href={link.key}>{link.label}</a> })),
            }}>
              <button className="mobile-nav" aria-label="打开主导航" aria-haspopup="menu"><MenuOutlined /></button>
            </Dropdown>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {error && <Alert className="biz-wrap" type="error" message={error} closable />}
        {section && login ? (
          <BusinessAccount key={section + login.user.id} userId={login.user.id} section={section} search={search} />
        ) : (
          <div className="biz-wrap">
            <Catalogue key={login?.user.id} search={search} clearSearch={()=>setSearch('')} showProduct={openQuote} userId={login?.user.id} />
          </div>
        )}
      </main>
      {!loginFor && (
        <footer className="biz-wrap demo-footer">
          本项目为个人技术实践作品，仅用于教学演示，不提供真实保险销售、承保及理赔服务。
        </footer>
      )}
      <Suspense fallback={<Spin fullscreen tip="正在加载…" />}>
        {login && id !== undefined && <ProductFlow key={id} id={id} close={() => setId(undefined)} signIn={() => { setId(undefined); setAuth({productId:id}); }} />}
        {(auth || protectedPage) && <LoginBox
          onCancel={()=>{
            setAuth(undefined);
            if (protectedPage) navigate('/', true);
          }}
          onSuccess={()=>{
            setAuth(undefined);
            if (auth?.productId != null) setId(auth.productId);
            if (auth?.path) navigate(auth.path);
          }}
        />}
      </Suspense>
    </div>
  );
}
