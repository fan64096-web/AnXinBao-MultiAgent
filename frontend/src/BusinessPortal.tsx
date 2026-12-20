import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Alert, Button, Dropdown, Empty, Skeleton, Spin, Switch } from 'antd';
import {
  ArrowDownOutlined, ArrowRightOutlined, CloseCircleFilled, CustomerServiceOutlined,
  DownOutlined, FileProtectOutlined, HomeOutlined, LogoutOutlined, MenuOutlined,
  ReloadOutlined, RightOutlined, SearchOutlined, UserOutlined,
} from '@ant-design/icons';
import { business, errorText, money, refreshLogin, saveLogin, type LoginData } from './businessClient';
import { sections, type Section } from './accountSections';
import { Brand } from './Brand';
import { CATEGORY_LABELS } from './categoryLabels';
import type { Product } from './types';
import lake from './lake-mist.webp';
import lakeMobile from './lake-mist-mobile.webp';
import './businessPortal.css';

const BusinessAccount = lazy(() => import('./BusinessAccount').then(m => ({ default: m.BusinessAccount })));
const LoginBox = lazy(() => import('./LoginBox'));
const ProductFlow = lazy(() => import('./ProductFlow').then(m => ({ default: m.ProductFlow })));

const shortcuts = [
  { key: 'plans', title: '保障方案', caption: '组合产品与年度预算' },
  { key: 'policies', title: '保单管理', caption: '查看保单与保障期限' },
  { key: 'claims', title: '理赔服务', caption: '查询进度与所需材料' },
  { key: 'orders', title: '订单中心', caption: '查看订单与支付状态' },
] as const;

function ServiceIcon({ name }: { name: Section }) {
  const symbols = {
    plans: <>
      <path d="M4 12 16 5l12 7-12 7-12-7Z" fill="#d3e6db"/>
      <path d="m4 17 12 7 12-7M4 22l12 7 12-7"/>
    </>,
    policies: <>
      <path d="M14 27H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h15a2 2 0 0 1 2 2v6M10 10h9m-9 5h4"/>
      <path d="M22 14c2 1.4 4 2 7 2.5v4c0 4.2-3.5 7.2-7 8.5-3.5-1.3-7-4.3-7-8.5v-4c3-.5 5-1.1 7-2.5Z" fill="#d3e6db"/>
      <path d="m19 21 2 2 4-4"/>
    </>,
    claims: <>
      <path d="M16 16C14 14.2 9.5 11.4 9.5 8a3.7 3.7 0 0 1 6.5-2.4A3.7 3.7 0 0 1 22.5 8C22.5 11.4 18 14.2 16 16Z" fill="#d3e6db"/>
      <path d="M3 18h5v10H3zM8 20l4-2h3l5 1a1.8 1.8 0 0 1-.3 3.5H15m5.7-.3 5.7-3.4c2.1-1.3 4.1 1.4 2.2 3L19 28h-3l-8-2"/>
    </>,
    orders: <>
      <path d="M5 4h22v24l-5-3-6 3-6-3-5 3V4Z" fill="#e1eee6"/>
      <path d="M10 10h12m-12 5h12m-12 5h6"/>
    </>,
  };
  return <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.65"
    strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{symbols[name]}</svg>;
}

// Keep short edition names and clauses together when a product wraps on a narrow card.
function ProductName({ name }: { name: string }) {
  const edition = /（[^（）]{1,6}）$/.exec(name);
  return edition
    ? <>{name.slice(0, edition.index)}<span className="product-edition">{edition[0]}</span></>
    : <>{name}</>;
}

function Catalogue({ showProduct }: { showProduct: (id: number) => void }) {
  const [category, setCategory] = useState('all');
  const [recommend, setRecommend] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, reload] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (recommend) {
      const categories = category === 'all' ? Object.keys(CATEGORY_LABELS) : [category];
      categories.forEach(c => params.append('categories', c));
      params.set('limit_per_category', '2');
    } else if (category !== 'all') {
      params.set('category', category);
    }
    const query = params.size ? '?' + params : '';
    business<Product[]>('/products' + (recommend ? '/candidates' : '') + query)
      .then(v => { if (active) setProducts(v); })
      .catch(e => { if (active) setError(errorText(e)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [category, recommend, revision]);

  const keyword = search.trim().toLowerCase();
  const shown = products.filter(p => (p.name + p.insurer).toLowerCase().includes(keyword));

  return (
    <section id="catalogue" className="biz-catalogue" aria-labelledby="catalogue-title">
      <div className="biz-sectionhead">
        <h2 id="catalogue-title">精选保险产品</h2>
        <span className="sr-only" role="status">{loading ? '正在加载产品…' : error || `共找到 ${shown.length} 款产品`}</span>
        <div className="biz-search" role="search">
          <SearchOutlined aria-hidden="true" />
          <input ref={searchInput} type="search" name="product" autoComplete="off" spellCheck={false} placeholder="搜索产品或保险公司…" value={search} onChange={e => setSearch(e.target.value)} aria-label="搜索产品或保险公司" />
          {search && <button aria-label="清空搜索" onClick={() => {
            setSearch('');
            searchInput.current?.focus();
          }}><CloseCircleFilled /></button>}
        </div>
      </div>
      <div className="biz-toolbar">
        <div className="biz-filter" role="group" aria-label="险种筛选">
          {['all', ...Object.keys(CATEGORY_LABELS)].map(key =>
            <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>
              {CATEGORY_LABELS[key] || '全部产品'}
            </button>
          )}
        </div>
        <label className="biz-recommend">只看推荐<Switch checked={recommend} onChange={setRecommend} aria-label="只看推荐" /></label>
      </div>
      {error ? (
        <Alert type="error" showIcon message={error} action={<Button onClick={() => reload(v => v + 1)}>重试</Button>} />
      ) : loading ? (
        <div className="biz-grid" aria-label="产品加载中" aria-busy="true">
          {[0, 1, 2].map(i => <div key={i} className="biz-card"><Skeleton active paragraph={{ rows: 4 }} /></div>)}
        </div>
      ) : !shown.length ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有匹配的产品">
          <Button onClick={() => { setSearch(''); setCategory('all'); setRecommend(false); }}>清除筛选</Button>
        </Empty>
      ) : (
        <div className="biz-grid">
          {shown.map(p =>
            <article key={p.id} className="biz-card" data-sprig={(p.id - 1) % 6}>
              <div className="biz-cardtop">
                <span className="biz-category">{CATEGORY_LABELS[p.category] || p.category}</span>
                <span>{p.insurer}</span>
              </div>
              <h3><button aria-haspopup="dialog" aria-label={'查看详情，' + p.name} onClick={() => showProduct(p.id)}><ProductName name={p.name} /></button></h3>
              <p>{p.description?.split(/(?<=[，。；])/).map((part, i) => <span key={i}>{part}</span>)}</p>
              <div className="biz-chips">{p.highlights?.slice(0, 2).map(h => <span key={h}>{h}</span>)}</div>
              <div className="biz-cardfoot">
                <div><b>{money(p.min_premium)}</b>{p.min_premium != null && <small> / 年起</small>}</div>
                <span className="biz-details" aria-hidden="true">查看详情 <ArrowRightOutlined /></span>
              </div>
            </article>
          )}
        </div>
      )}
    </section>
  );
}

const links = [
  { key: '/', label: '保险商城', icon: <HomeOutlined /> },
  { key: '/account/plans', label: '个人中心', icon: <UserOutlined /> },
  { key: '/advisor', label: '智能顾问', icon: <CustomerServiceOutlined /> },
];

interface PortalProps {
  login: LoginData | null;
  section?: Section;
  loginFor?: string;
}

export function BusinessPortal({ login, section, loginFor }: PortalProps) {
  const [auth, setAuth] = useState(Boolean(loginFor));
  const [id, setId] = useState<number>();
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);

  async function accountAction(refresh: boolean) {
    setWorking(true);
    setError('');
    try {
      if (refresh) {
        await refreshLogin();
      } else {
        await business('/auth/logout', 'POST');
        saveLogin(null);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setWorking(false);
    }
  }

  const activeLink = section ? '/account/plans' : loginFor ? window.location.pathname : '/';
  return (
    <div className="biz-shell">
      <header className="biz-header">
        <div className="biz-wrap">
          <Brand />
          <nav aria-label="主导航">
            {links.map(link => <a key={link.key} aria-current={link.key === activeLink ? 'page' : undefined}
              href={link.key}>{link.label}</a>)}
          </nav>
          <div className="biz-user">
            {login ? (
              <Dropdown trigger={['click']} disabled={working} menu={{
                items: [
                  { key: 'refresh', icon: <ReloadOutlined />, label: '刷新登录状态' },
                  { key: 'logout', icon: <LogoutOutlined />, label: '退出登录' },
                ],
                onClick: ({ key }) => void accountAction(key === 'refresh'),
              }}>
                <button className="biz-login" aria-haspopup="menu"><UserOutlined />
                  <span>{login.user.display_name || login.user.username}</span><DownOutlined />
                </button>
              </Dropdown>
            ) : (
              <button className="biz-login" aria-haspopup="dialog" onClick={() => setAuth(true)}><UserOutlined /> 登录 / 注册</button>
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
        {loginFor || (section && !login) ? (
          <section className="biz-gate biz-wrap">
            {loginFor === '智能顾问' ? <CustomerServiceOutlined /> : <FileProtectOutlined />}
            <h1>{section ? sections[section].name : loginFor}</h1>
            <p>{section ? '登录后查看你的保障记录。' : '登录安心保账号后继续。'}</p>
            <Button type="primary" onClick={() => setAuth(true)}>登录账号</Button>
          </section>
        ) : section && login ? (
          <BusinessAccount key={section + login.user.id} userId={login.user.id} section={section} />
        ) : (
          <>
            <section className="biz-hero">
              <picture aria-hidden="true">
                <source media="(max-width: 680px)" srcSet={lakeMobile} width="1080" height="1120" />
                <img src={lake} alt="" width="2048" height="1152" {...{ fetchpriority: 'high' }} />
              </picture>
              <div className="biz-wrap">
                <h1>为生活，留一份安心</h1>
                <p>为全家挑选合适的保险，轻松管理保单与理赔。</p>
                <div className="hero-actions">
                  <a className="biz-primary" href="#catalogue">浏览保险产品 <ArrowDownOutlined /></a>
                  <a href="/advisor"><CustomerServiceOutlined /> 咨询智能顾问</a>
                </div>
              </div>
            </section>
            <div className="biz-wrap">
              <nav className="biz-shortcuts" aria-label="常用服务">
                {shortcuts.map(({ key, title, caption }) =>
                  <a key={key} href={'/account/' + key}>
                    <span className="biz-shorticon"><ServiceIcon name={key} /></span>
                    <div><b>{title}</b><small>{caption}</small></div>
                    <RightOutlined aria-hidden="true" />
                  </a>
                )}
              </nav>
              <Catalogue showProduct={setId} />
            </div>
          </>
        )}
      </main>
      {!section && !loginFor && (
        <footer className="biz-wrap demo-footer">
          本项目为个人技术实践作品，仅用于教学演示，不提供真实保险销售、承保及理赔服务。
        </footer>
      )}
      <Suspense fallback={<Spin fullscreen tip="正在加载…" />}>
        {id !== undefined && <ProductFlow key={id} id={id} close={() => setId(undefined)} signIn={() => setAuth(true)} />}
        {auth && <LoginBox close={() => setAuth(false)} />}
      </Suspense>
    </div>
  );
}
