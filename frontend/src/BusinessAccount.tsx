import { useEffect, useState } from 'react';
import { Alert, Button, Empty, Modal, Select, Spin } from 'antd';
import { ArrowRightOutlined, DownloadOutlined, FileProtectOutlined } from '@ant-design/icons';
import { business, dateText, errorText, money } from './businessClient';
import { CATEGORY_LABELS } from './categoryLabels';
import type { Product } from './types';

export const sections = {
  plans: {name:'保险方案', path:'/insurance-plans'},
  policies: {name:'我的保单', path:'/policies'},
  claims: {name:'理赔记录', path:'/claims'},
  orders: {name:'我的订单', path:'/orders'},
};
export type Section = keyof typeof sections;
const labels: Record<string,string> = {
  active:'生效中', pending:'待生效', expired:'已到期', terminated:'已终止', uninsured:'未投保',
  applying:'部分已投保', insured:'已投保', submitted:'已提交', reviewing:'审核中', approved:'已通过',
  rejected:'已拒赔', paid:'已支付', completed:'已完成', cancelled:'已取消', pending_policy:'待出单', pending_payment:'待支付',
};
type Amount = string | number | null;
interface Line { id?: string; product_id:number; product?:{name:string}; product_name?:string; status?:string; quote_id?:string; annual_premium_budget?:Amount; recommendation_reason?:string }
interface Entry {
  id:string; status:string; product?:{name:string}; plan_name?:string; policy_number?:string; claim_number?:string; order_number?:string;
  summary?:string; description?:string; status_message?:string; items?:Line[]; claim_type?:string;
  total_premium?:Amount; premium_amount?:Amount; amount?:Amount; annual_premium_budget?:Amount;
  coverage_amount?:Amount; created_at?:string; submitted_at?:string; effective_at?:string; expires_at?:string; updated_at?:string;
  insured_name?:string; holder_name?:string; application_no?:string; policy?:{policy_number:string}; quote_ids?:string[];
}
interface Guide {product_name:string; steps:{title:string;description:string}[];materials:{name:string;required:boolean;remark:string}[];notes:string[]}
const titleOf=(x:Entry)=>x.plan_name || x.product?.name || (x.claim_type ? (CATEGORY_LABELS[x.claim_type] || x.claim_type)+'理赔' : x.order_number || '订单');
function statusTag(value:string){return <span className={'biz-status s-'+value}>{labels[value]||value}</span>}
const filters:Partial<Record<Section,string[]>>={policies:['all','active','pending','expired','terminated'],claims:['all','submitted','reviewing','approved','rejected','paid']};

export function BusinessAccount({section}: {section:Section}){
  const [rows,setRows]=useState<Entry[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(''),[actionError,setActionError]=useState('');
  const [filter,setFilter]=useState('all'),[policyId,setPolicyId]=useState('');
  const [revision,reload]=useState(0);
  const [detail,setDetail]=useState<Entry>(),[guide,setGuide]=useState<Guide>();
  const [busy,setBusy]=useState(false),[creating,setCreating]=useState(false);
  const [products,setProducts]=useState<Product[]>([]),[selected,setSelected]=useState<number[]>([]);
  const [planName,setPlanName]=useState('');
  const [budgets,setBudgets]=useState<Record<number,string>>({});
  const [feedback,setFeedback]=useState('');
  const [policyOptions,setPolicyOptions]=useState<Entry[]>([]);
  const path=sections[section].path;
  useEffect(()=>{
    let active=true;setLoading(true);setError('');
    const q=new URLSearchParams();
    if(section==='policies'||(section==='claims'&&filter!=='all'))q.set('status',filter);
    if(section==='claims'&&policyId)q.set('policy_id',policyId);
    business<{items:Entry[]}>(path+(q.size?'?'+q:''),'GET',undefined,true)
      .then(data=>{if(active)setRows(data.items);}).catch(e=>{if(active){setRows([]);setError(errorText(e));}})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[path,section,filter,policyId,revision]);
  useEffect(()=>{let active=true;if(section==='claims')business<{items:Entry[]}>('/policies?status=all','GET',undefined,true)
    .then(v=>{if(active)setPolicyOptions(v.items);}).catch(e=>{if(active)setActionError(errorText(e));});return()=>{active=false;};},[section]);
  async function act(fn:()=>Promise<void>){
    setBusy(true);setActionError('');setFeedback('');
    try{await fn();}catch(e){setActionError(errorText(e));}finally{setBusy(false);}
  }
  const openEntry=(id:string)=>act(async()=>{setGuide(undefined);setDetail(await business<Entry>(path+'/'+id,'GET',undefined,true));});
  const amountOf=(row:Entry)=>section==='plans'?row.annual_premium_budget:section==='orders'?row.total_premium:section==='policies'?row.premium_amount:row.amount;
  const openCreate=()=>act(async()=>{setProducts(await business<Product[]>('/products'));setSelected([]);setBudgets({});setPlanName('');setCreating(true);});
  async function savePlan(){
    const result=await business<Entry>('/insurance-plans/current','PUT',{plan_name:planName.trim(),items:selected.map((id,i)=>({
      product_id:id,category:products.find(p=>p.id===id)!.category,priority:i+1,annual_premium_budget:budgets[id]?Number(budgets[id]):null,
    }))},true);
    setCreating(false);setDetail(result);reload(v=>v+1);setFeedback('方案已保存');
  }
  const fields=detail?[
    ['订单号',detail.order_number],['保单号',detail.policy_number||detail.policy?.policy_number],['投保申请号',detail.application_no],
    ['理赔案件号',detail.claim_number],['投保人',detail.holder_name],['被保险人',detail.insured_name],
    ['保额',detail.coverage_amount!=null?money(detail.coverage_amount):undefined],['生效日期',detail.effective_at&&dateText(detail.effective_at)],
    ['有效期至',detail.expires_at&&dateText(detail.expires_at)],['提交日期',detail.submitted_at&&dateText(detail.submitted_at)],
    ['创建日期',detail.created_at&&dateText(detail.created_at)],['更新时间',detail.updated_at&&dateText(detail.updated_at)],
  ].filter(([,v])=>v):[];
  const errorBox=actionError&&<Alert type="error" showIcon message={actionError}/>;
  return <section className="biz-account">
    <div className="biz-sectionhead"><div><div className="biz-breadcrumb">安心保 / 个人中心</div><h1>{sections[section].name}</h1></div>
      {section==='plans'&&<div className="biz-actions"><Button loading={busy} onClick={()=>openEntry('current')}>当前方案</Button><Button type="primary" onClick={openCreate}>新建方案</Button></div>}
      {section==='claims'&&<Button href="/api/v1/claim-guides/application-form" icon={<DownloadOutlined/>}>申请表 PDF</Button>}
    </div>
    <nav className="biz-accountnav">{(Object.keys(sections) as Section[]).map(k=><a className={k===section?'selected':''} key={k} href={'/account/'+k}>{sections[k].name}</a>)}</nav>
    {filters[section]&&<div className="biz-filter">{filters[section]!.map(k=><button className={filter===k?'selected':''} key={k} onClick={()=>setFilter(k)}>{labels[k]||'全部'}</button>)}
      {section==='claims'&&<select aria-label="按保单筛选" value={policyId} onChange={e=>setPolicyId(e.target.value)}><option value="">所有保单</option>{policyOptions.map(p=><option key={p.id} value={p.id}>{p.product?.name} · {p.policy_number}</option>)}</select>}</div>}
    {feedback&&<Alert type="success" message={feedback} closable/>}{!detail&&!creating&&errorBox}
    {error?<Alert type="error" message={error} action={<Button onClick={()=>reload(v=>v+1)}>重试</Button>}/>:loading?<Spin/>:
    rows.length===0?<Empty description="当前条件下暂无记录"/>:<div className="biz-records">{rows.map(row=>
      <button className="biz-record" key={row.id} disabled={busy} onClick={()=>openEntry(row.id)}>
        <span className="biz-recordicon"><FileProtectOutlined/></span><span className="biz-recordtitle"><b>{titleOf(row)}</b><small>{row.claim_number||row.policy_number||row.summary||dateText(row.created_at||row.updated_at)}</small></span>
        {statusTag(row.status)}<strong>{money(amountOf(row))}</strong><ArrowRightOutlined/></button>)}</div>}
    <Modal open={!!detail} title={guide?'理赔指引':sections[section].name+'详情'} footer={null} onCancel={()=>{setDetail(undefined);setGuide(undefined);setActionError('');}} width={640}>
      {detail&&<div className="biz-form">{errorBox}
        {guide?<><h3>{guide.product_name}</h3><ol>{guide.steps.map(s=><li key={s.title}><b>{s.title}</b><p>{s.description}</p></li>)}</ol>
          <h3>申请材料</h3>{guide.materials.map(m=><p key={m.name}>{m.required?'必需':'可选'} · {m.name}　{m.remark}</p>)}{guide.notes.map(n=><small key={n}>{n}</small>)}
          <Button href="/api/v1/claim-guides/application-form" icon={<DownloadOutlined/>}>下载理赔申请表</Button></>:
        <><h2>{titleOf(detail)}</h2>{statusTag(detail.status)}
        <div className="biz-offer"><span>{section==='plans'?'年缴预算':section==='claims'?'申请金额':section==='orders'?'订单总额':'保费'}</span><strong>{money(amountOf(detail))}</strong></div>
        <div className="biz-dl">{fields.map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
        {(detail.summary||detail.description||detail.status_message)&&<p>{[detail.summary,detail.description,detail.status_message].filter(Boolean).join(' · ')}</p>}
        {detail.items?.map((item,i)=><div className="biz-line" key={item.id||item.quote_id||i}><b>{item.product?.name||item.product_name||'产品 '+item.product_id}</b>
          {item.recommendation_reason&&<small>{item.recommendation_reason}</small>}
          {item.status==='insured'?statusTag('insured'):section==='plans'&&item.id&&<Button loading={busy} onClick={()=>Modal.confirm({title:'确认将这一项标记为已投保？',content:'将更新方案状态，并生成教学保单。',okText:'确认投保',cancelText:'返回',onOk:()=>act(async()=>{
            setDetail(await business<Entry>(path+'/'+detail.id+'/items/'+item.id+'/insured','PATCH',undefined,true));reload(v=>v+1);setFeedback('投保状态已更新');
          })})}>标记已投保</Button>}</div>)}
        {section==='policies'&&<Button type="primary" loading={busy} onClick={()=>act(async()=>setGuide(await business<Guide>('/claim-guides/'+detail.id,'GET',undefined,true)))}>查看理赔指引</Button>}
        {section==='orders'&&detail.status==='pending_payment'&&<Button loading={busy} onClick={()=>Modal.confirm({title:'确认取消这笔订单？',okText:'取消订单',cancelText:'保留订单',onOk:()=>act(async()=>{
          setDetail(await business<Entry>(path+'/'+detail.id+'/cancel','POST',undefined,true));reload(v=>v+1);setFeedback('订单已取消');
        })})}>取消订单</Button>}</>}
      </div>}
    </Modal>
    <Modal open={creating} title="新建保障方案" footer={null} onCancel={()=>setCreating(false)}>
      <form className="biz-form" onSubmit={e=>{e.preventDefault();if(selected.length&&planName.trim())void act(savePlan);}}>
        {errorBox}<label>方案名称<input required maxLength={120} value={planName} onChange={e=>setPlanName(e.target.value)} placeholder="例如：家庭医疗与意外保障"/></label>
        <label>组合产品<Select mode="multiple" placeholder="选择一款或多款产品" optionFilterProp="label" value={selected} onChange={setSelected} options={products.map(p=>({value:p.id,label:p.name}))}/></label>
        {selected.map(id=><label key={id}>{products.find(p=>p.id===id)?.name} · 年预算（元）
        <input type="number" min="0" step=".01" value={budgets[id]||''} placeholder="选填" onChange={e=>setBudgets({...budgets,[id]:e.target.value})}/></label>)}
        <Button type="primary" htmlType="submit" disabled={!selected.length||!planName.trim()} loading={busy}>保存方案</Button>
      </form>
    </Modal>
  </section>
}
