import { useEffect, useState } from 'react';
import { Alert, Button, Empty, Modal, Spin } from 'antd';
import { ArrowRightOutlined, SafetyCertificateOutlined, HeartOutlined, MedicineBoxOutlined,
  CompassOutlined, BankOutlined, FileProtectOutlined, ProfileOutlined, WalletOutlined, CustomerServiceOutlined,
  SearchOutlined, UserOutlined, MenuOutlined } from '@ant-design/icons';
import { business, errorText, money, readLogin, refreshLogin, saveLogin, type LoginData } from './businessClient';
import { BusinessAccount, sections, type Section } from './BusinessAccount';
import { ProductFlow } from './ProductFlow';
import { CATEGORY_LABELS } from './categoryLabels';
import type { Product } from './types';
import './businessPortal.css';

const art = {medical:MedicineBoxOutlined, critical_illness:HeartOutlined, accident:CompassOutlined, life:BankOutlined};
const shortcuts = [
  {key:'plans',title:'保障方案',caption:'组合产品与年度预算',icon:ProfileOutlined},
  {key:'policies',title:'保单管理',caption:'查阅保单与保障期限',icon:FileProtectOutlined},
  {key:'claims',title:'理赔服务',caption:'跟踪案件与申请材料',icon:MedicineBoxOutlined},
  {key:'orders',title:'订单中心',caption:'查看投保订单与进度',icon:WalletOutlined},
];

function LoginBox({close}:{close:()=>void}) {
  const [register,setRegister]=useState(false),[username,setUsername]=useState(''),[password,setPassword]=useState(''),[email,setEmail]=useState('');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  async function submit(){
    setBusy(true);setError('');
    try{
      if(register) {
        await business<LoginData>('/auth/register','POST',{username:username.trim(),email,password});
        setRegister(false);
      }
      const login=await business<LoginData>('/auth/login','POST',{username:username.trim(),password});
      saveLogin(login);close();
    }catch(e){setError(errorText(e));}finally{setBusy(false);}
  }
  return <Modal title={register?'注册安心保账号':'登录安心保'} open onCancel={close} footer={null} width={400}>
    <form className="biz-form" onSubmit={e=>{e.preventDefault();void submit();}}>
      {error&&<Alert message={error} type="error"/>}
      <label>用户名<input value={username} required autoComplete="username" onChange={e=>setUsername(e.target.value)}/></label>
      {register&&<label>邮箱<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>}
      <label>密码<input type="password" required minLength={register?6:undefined} value={password} autoComplete={register?'new-password':'current-password'} onChange={e=>setPassword(e.target.value)}/></label>
      <Button type="primary" htmlType="submit" loading={busy}>{register?'注册并登录':'登录'}</Button>
      <Button type="link" disabled={busy} onClick={()=>{setRegister(!register);setError('');}}>{register?'使用已有账号登录':'注册新账号'}</Button>
    </form></Modal>
}

function Catalogue({showProduct}:{showProduct:(id:number)=>void}){
  const [category,setCategory]=useState('all'),[recommend,setRecommend]=useState(false),[search,setSearch]=useState('');
  const [products,setProducts]=useState<Product[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,reload]=useState(0);
  useEffect(()=>{
    let active=true;setLoading(true);setError('');
    const params=new URLSearchParams();
    if(recommend){(category==='all'?Object.keys(CATEGORY_LABELS):[category]).forEach(c=>params.append('categories',c));params.set('limit_per_category','2');}
    else if(category!=='all')params.set('category',category);
    business<Product[]>('/products'+(recommend?'/candidates':'')+(params.size?'?'+params:'')).then(v=>{if(active)setProducts(v);})
      .catch(e=>{if(active)setError(errorText(e));}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[category,recommend,revision]);
  const shown=products.filter(p=>(p.name+p.insurer).includes(search.trim()));
  return <section id="catalogue" className="biz-catalogue">
    <div className="biz-sectionhead"><div><p className="biz-eyebrow">产品目录</p><h2>精选保险产品</h2></div>
      <label className="biz-search"><SearchOutlined/><input placeholder="搜索产品或保险公司" value={search} onChange={e=>setSearch(e.target.value)} aria-label="搜索产品"/></label></div>
    <div className="biz-toolbar"><div className="biz-filter">{['all',...Object.keys(CATEGORY_LABELS)].map(k=><button key={k} className={category===k?'selected':''} onClick={()=>setCategory(k)}>{CATEGORY_LABELS[k]||'全部产品'}</button>)}</div>
      <label className="biz-recommend"><input type="checkbox" checked={recommend} onChange={e=>setRecommend(e.target.checked)}/> 优先看推荐</label></div>
    {error?<Alert type="error" message={error} action={<Button onClick={()=>reload(v=>v+1)}>重试</Button>}/>:loading?<Spin/>:!shown.length?<Empty description="没有匹配的产品"/>:
    <div className="biz-grid">{shown.map(p=>{const Icon=art[p.category]||SafetyCertificateOutlined;
      return <article key={p.id} className={'biz-card c-'+p.category}>
        <div className="biz-cardtop"><span className="biz-symbol"><Icon/></span><span>{CATEGORY_LABELS[p.category]||p.category}</span></div>
        <small>{p.insurer}</small><h3><button onClick={()=>showProduct(p.id)}>{p.name}</button></h3>
        <p>{p.description}</p><div className="biz-chips">{p.highlights?.slice(0,2).map(h=><span key={h}>{h}</span>)}</div>
        <div className="biz-cardfoot"><div><b>{money(p.min_premium)}</b><small> / 年起</small></div>
          <button onClick={()=>showProduct(p.id)} aria-label={'查看'+p.name}>查看产品 <ArrowRightOutlined/></button></div>
      </article>})}</div>}
  </section>
}

export function BusinessPortal({section,loginFor}:{section?:Section;loginFor?:string}) {
  const [login,setLogin]=useState(readLogin),[auth,setAuth]=useState(Boolean(loginFor)),[id,setId]=useState<number>();
  const [error,setError]=useState(''),[menu,setMenu]=useState(false),[working,setWorking]=useState(false);
  useEffect(()=>{const listener=()=>setLogin(readLogin());window.addEventListener('business-auth',listener);return()=>window.removeEventListener('business-auth',listener);},[]);
  async function accountAction(refresh:boolean){
    setWorking(true);setError('');
    try{if(refresh){await refreshLogin();}else{await business('/auth/logout','POST');saveLogin(null);}setMenu(false);}
    catch(e){setError(errorText(e));}finally{setWorking(false);}
  }
  return <div className="biz-shell"><header className="biz-header"><div className="biz-wrap">
    <a className="biz-brand" href="/"><span><SafetyCertificateOutlined/></span>安心保</a>
    <nav><a className={!section&&!loginFor?'active':''} href="/">保险商城</a><a className={section?'active':''} href="/account/plans">个人中心</a><a className={loginFor==='智能客服'?'active':''} href="/advisor"><CustomerServiceOutlined/> 智能客服</a></nav>
    <div className="biz-user">{login?<><button className="biz-login" onClick={()=>setMenu(!menu)}><UserOutlined/> {login.user.display_name||login.user.username} <MenuOutlined/></button>
      {menu&&<div className="biz-menu"><button disabled={working} onClick={()=>accountAction(true)}>刷新登录状态</button><button disabled={working} onClick={()=>accountAction(false)}>退出登录</button></div>}</>:
      <button className="biz-login" onClick={()=>setAuth(true)}><UserOutlined/> 登录 / 注册</button>}</div>
  </div></header><main className="biz-wrap">{error&&<Alert type="error" message={error} closable/>}
    {loginFor?<section className="biz-gate"><CustomerServiceOutlined/><h1>{loginFor}</h1><p>登录安心保账号后继续。</p>
        <Button type="primary" onClick={()=>setAuth(true)}>登录账号</Button></section>:
    !section?<><section className="biz-hero"><div><span className="biz-herolabel">安心保 · 个人与家庭保障</span>
      <h1>为每一种生活<br/>选一份安心</h1><p>从产品试算到保单理赔，在这里管理你的保障。</p>
      <a className="biz-primary" href="#catalogue">浏览保险产品 <ArrowRightOutlined/></a></div></section>
      <div className="biz-shortcuts">{shortcuts.map(({key,title,caption,icon:Icon})=><a key={key} href={'/account/'+key}>
        <span className="biz-shorticon"><Icon/></span><div><b>{title}</b><small>{caption}</small></div><ArrowRightOutlined/></a>)}</div>
      <Catalogue showProduct={setId}/></>:login?<BusinessAccount key={section+login.user.id} section={section}/>:<section className="biz-gate">
        <FileProtectOutlined/><h1>{sections[section].name}</h1><p>登录后查看属于你的保障记录。</p><Button type="primary" onClick={()=>setAuth(true)}>登录账号</Button></section>}
    </main><footer className="biz-footer"><span>安心保 · 保险业务教学演示</span><a href="/business-lab">业务接口联调 <ArrowRightOutlined/></a></footer>
    {id!==undefined&&<ProductFlow key={id} id={id} close={()=>setId(undefined)} signIn={()=>setAuth(true)}/>}
    {auth&&<LoginBox close={()=>setAuth(false)}/>}
  </div>
}
