import { useEffect, useMemo, useState } from 'react';
import { Alert, Button, Empty, Modal, Select, Spin } from 'antd';
import { RightOutlined, DownloadOutlined, FileProtectOutlined, PlusOutlined, WalletOutlined, ProfileOutlined, MedicineBoxOutlined } from '@ant-design/icons';
import { business, BusinessError, dateText, errorText, money } from './businessClient';
import { CATEGORY_LABELS } from './categoryLabels';
import type { Product } from './types';

import { sections, type Section } from './accountSections';

const labels: Record<string,string> = {
  active:'生效中', pending:'待生效', expired:'已到期', terminated:'已终止', uninsured:'未投保',
  applying:'部分已投保', insured:'已投保', submitted:'已提交', reviewing:'审核中', approved:'已通过',
  rejected:'已拒赔', paid:'已支付', completed:'已完成', cancelled:'已取消', pending_policy:'待出单', pending_payment:'待支付',
};
type Amount = string | number | null;
interface Line { id?: string; product_id:number; product?:{name:string}; product_name?:string; status?:string; quote_id?:string; annual_premium_budget?:Amount; recommendation_reason?:string }
interface Entry {
  simulatedAt?:string;
  id:string; status:string; product?:{name:string}; plan_name?:string; policy_number?:string; claim_number?:string; order_number?:string;
  summary?:string; description?:string; status_message?:string; items?:Line[]; claim_type?:string;
  total_premium?:Amount; premium_amount?:Amount; amount?:Amount; annual_premium_budget?:Amount;
  coverage_amount?:Amount; created_at?:string; submitted_at?:string; effective_at?:string; expires_at?:string; updated_at?:string;
  insured_name?:string; holder_name?:string; application_no?:string; policy?:{policy_number:string}; quote_ids?:string[];
}
interface Guide {product_name:string; steps:{title:string;description:string}[];materials:{name:string;required:boolean;remark:string}[];notes:string[]}
const entryTitle=(x:Entry)=>x.plan_name || x.product?.name || (x.claim_type ? (CATEGORY_LABELS[x.claim_type] || x.claim_type)+'理赔' : x.order_number || '订单');
function statusTag(value:string){return <span className={'biz-status s-'+value}>{labels[value]||value}</span>}
const filters:Partial<Record<Section,string[]>>={orders:['all','pending_payment','insured','cancelled'],policies:['all','active','pending','expired','terminated'],claims:['all','submitted','reviewing','approved','rejected','paid']};

// Simulated payments are private to this browser profile and account.
// Store no product, policy or customer details. The server remains authoritative.
function paymentDates(key:string):Record<string,string> {
  try {
    const data = JSON.parse(localStorage.getItem(key) || '{}');
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch { return {}; }
}

export function BusinessAccount({section,userId}: {section:Section;userId:number}){
  const storageKey = 'anxinbao:demo-payments:v1:' + userId;
  const [paidDates,setPaidDates] = useState(() => paymentDates(storageKey));
  const [demoOrders,setDemoOrders] = useState<Entry[]>([]);
  const [confirming,setConfirming] = useState(false);
  const [catalog,setCatalog] = useState<Product[]>([]);
  const productMap = useMemo(() => new Map(catalog.map(p => [p.id,p])), [catalog]);
  const productName = (item:Line) => item.product?.name || item.product_name ||
    productMap.get(Number(item.product_id))?.name || '保险产品 #' + item.product_id;
  const titleOf = (entry:Entry) => entry.order_number && entry.items?.length
    ? entry.items.map(productName).join('、') : entryTitle(entry);
  const asOrder = (row:Entry):Entry => row.status==='pending_payment' && paidDates[row.id]
    ? {...row, status:'insured', simulatedAt:paidDates[row.id]} : row;
  const hasPayments = Object.keys(paidDates).length > 0;
  useEffect(() => {
    function sync(e:StorageEvent) {
      if (e.key===storageKey || e.key===null) setPaidDates(paymentDates(storageKey));
    }
    window.addEventListener('storage',sync);
    return () => window.removeEventListener('storage',sync);
  },[storageKey]);
  useEffect(() => {
    let active=true;
    if (section==='orders' || (section==='policies' && hasPayments)) {
      business<Product[]>('/products').then(list=>{if(active)setCatalog(list);}).catch(()=>{});
    }
    if (section==='policies' && hasPayments) {
      business<{items:Entry[]}>('/orders','GET',undefined,true)
        .then(data=>{if(active)setDemoOrders(data.items);})
        .catch(()=>{if(active)setActionError('模拟保单暂时无法加载，请刷新重试。');});
    }
    return () => {active=false;};
  },[section,hasPayments]);

  const [modal, contextHolder] = Modal.useModal();
  const RecordIcon = { plans: ProfileOutlined, policies: FileProtectOutlined, claims: MedicineBoxOutlined, orders: WalletOutlined }[section];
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
  const serverFilter=section==='orders'?'all':filter;
  useEffect(()=>{
    let active=true;setLoading(true);setError('');
    const q=new URLSearchParams();
    if(section==='policies'||(section==='claims'&&serverFilter!=='all'))q.set('status',serverFilter);
    if(section==='claims'&&policyId)q.set('policy_id',policyId);
    business<{items:Entry[]}>(path+(q.size?'?'+q:''),'GET',undefined,true)
      .then(data=>{if(active)setRows(data.items);}).catch(e=>{if(active){setRows([]);setError(errorText(e));}})
      .finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[path,section,serverFilter,policyId,revision]);
  useEffect(()=>{let active=true;if(section==='claims')business<{items:Entry[]}>('/policies?status=all','GET',undefined,true)
    .then(v=>{if(active)setPolicyOptions(v.items);}).catch(e=>{if(active)setActionError(errorText(e));});return()=>{active=false;};},[section]);
  async function act(fn:()=>Promise<void>){
    setBusy(true);setActionError('');setFeedback('');
    try{await fn();}catch(e){setActionError(errorText(e));}finally{setBusy(false);}
  }
  const visibleRows = section==='orders'
    ? rows.map(asOrder).filter(row=>filter==='all'||row.status===filter)
    : section==='policies' && (filter==='all'||filter==='active')
      ? [...demoOrders.map(asOrder).filter(row=>row.simulatedAt)
          .map(row=>({...row, premium_amount:row.total_premium, status:'active'})), ...rows]
      : rows;
  const current = section==='orders' && detail ? asOrder(detail) : detail;
  const openEntry=(row:Entry|'current')=>act(async()=>{
    setGuide(undefined);
    if (row!=='current' && section==='policies' && row.simulatedAt) {setDetail(row);return;}
    setDetail(await business<Entry>(path+'/'+(row==='current'?row:row.id),'GET',undefined,true));
  });
  async function cancelOrder(order:Entry) {
    const url = '/orders/' + order.id;
    let result:Entry | undefined;
    try {
      result = await business<Entry>(url + '/cancel','POST',undefined,true);
    } catch (error) {
      if (error instanceof BusinessError && error.status >= 400 && error.status < 500) throw error;
    }
    // A failed response can arrive after the cancellation has committed.
    // Read back the order once, without submitting another cancellation.
    if (result?.id !== order.id || result.status !== 'cancelled') {
      try {
        result = await business<Entry>(url,'GET',undefined,true);
        if (result?.id !== order.id || !result.status) throw new Error();
      } catch {
        throw new Error('暂时无法确认取消结果，请刷新订单查看最新状态。');
      }
    }
    setDetail(result);
    setRows(list=>list.map(row=>row.id===order.id ? result! : row));
    if (result.status !== 'cancelled') {
      throw new Error('订单尚未取消，当前状态为「' + (labels[result.status] || result.status) + '」。');
    }
    setFeedback('订单已取消');
  }
  function paid() {
    if (!current || current.status!=='pending_payment' || section!=='orders') return;
    const next={...paymentDates(storageKey),[current.id]:new Date().toISOString()};
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setActionError('无法保存模拟支付结果，请允许浏览器使用本地存储。');
      setConfirming(false);
      return;
    }
    setPaidDates(next);
    setConfirming(false);
    setFilter('insured');
    setActionError('');
    setFeedback('模拟支付成功，订单已归入「已投保」。');
  }
  const amountOf=(row:Entry)=>section==='plans'?row.annual_premium_budget:section==='orders'?row.total_premium:section==='policies'?row.premium_amount:row.amount;
  const openCreate=()=>act(async()=>{setProducts(await business<Product[]>('/products'));setSelected([]);setBudgets({});setPlanName('');setCreating(true);});
  async function savePlan(){
    const result=await business<Entry>('/insurance-plans/current','PUT',{plan_name:planName.trim(),items:selected.map((id,i)=>({
      product_id:id,category:products.find(p=>p.id===id)!.category,priority:i+1,annual_premium_budget:budgets[id]?Number(budgets[id]):null,
    }))},true);
    setCreating(false);setDetail(result);reload(v=>v+1);setFeedback('方案已保存');
  }
  const fields=detail?[
    ['订单号',detail.order_number],['模拟支付时间',current?.simulatedAt && new Date(current.simulatedAt).toLocaleString('zh-CN')],['保单号',detail.policy_number||detail.policy?.policy_number],['投保申请号',detail.application_no],
    ['理赔案件号',detail.claim_number],['投保人',detail.holder_name],['被保险人',detail.insured_name],
    ['保额',detail.coverage_amount!=null?money(detail.coverage_amount):undefined],['生效日期',detail.effective_at&&dateText(detail.effective_at)],
    ['有效期至',detail.expires_at&&dateText(detail.expires_at)],['提交日期',detail.submitted_at&&dateText(detail.submitted_at)],
    ['创建日期',detail.created_at&&dateText(detail.created_at)],['更新时间',detail.updated_at&&dateText(detail.updated_at)],
  ].filter(([,v])=>v):[];
  const errorBox=actionError&&<Alert type="error" showIcon message={actionError}/>;
  return <section className="biz-account biz-wrap">
    {contextHolder}
    <div className="biz-sectionhead"><div><div className="biz-breadcrumb"><a href="/">安心保</a><RightOutlined/>个人中心</div><h1>{sections[section].name}</h1></div>
      {section==='plans'&&<div className="biz-actions"><Button loading={busy} onClick={()=>openEntry('current')}>当前方案</Button><Button type="primary" icon={<PlusOutlined/>} disabled={busy} onClick={openCreate}>新建方案</Button></div>}
      {section==='claims'&&<Button href="/api/v1/claim-guides/application-form" icon={<DownloadOutlined/>}>申请表 PDF</Button>}
    </div>
    <nav aria-label="个人中心" className="biz-accountnav">{(Object.keys(sections) as Section[]).map(k=><a aria-current={k===section?'page':undefined} key={k} href={'/account/'+k}>{sections[k].name}</a>)}</nav>
    {filters[section]&&<div className="biz-filter" role="group" aria-label="按状态筛选">{filters[section]!.map(k=><button aria-pressed={filter===k} key={k} onClick={()=>setFilter(k)}>{labels[k]||'全部'}</button>)}
      {section==='claims'&&<select name="policy" aria-label="按保单筛选" value={policyId} onChange={e=>setPolicyId(e.target.value)}><option value="">所有保单</option>{policyOptions.map(p=><option key={p.id} value={p.id}>{p.product?.name} · {p.policy_number}</option>)}</select>}</div>}
    {feedback&&<Alert aria-live="polite" type="success" message={feedback} closable/>}{!detail&&!creating&&errorBox}
    {error?<Alert type="error" message={error} action={<Button onClick={()=>reload(v=>v+1)}>重试</Button>}/>:loading?<Spin/>:
    visibleRows.length===0?<Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="当前条件下暂无记录">
      {section==='plans' && <Button onClick={openCreate} loading={busy}>创建保障方案</Button>}
      {section==='claims' && <Button href="/account/policies">查看保单与理赔指引</Button>}
      {(section==='orders' || section==='policies') && <Button href="/#catalogue">浏览保险产品</Button>}
    </Empty>:<div className="biz-records">{visibleRows.map(row=>
      <button aria-haspopup="dialog" className="biz-record" key={row.id} disabled={busy} onClick={()=>openEntry(row)}>
        <span className="biz-recordicon"><RecordIcon/></span><span className="biz-recordtitle"><b>{titleOf(row)}</b><small>{row.simulatedAt && '模拟 · '}{row.claim_number||row.policy_number||row.order_number||row.summary||dateText(row.created_at||row.updated_at)}</small></span>
        {statusTag(row.status)}<strong>{money(amountOf(row))}</strong><RightOutlined/></button>)}</div>}
    <Modal open={!!detail} title={guide?'理赔指引':sections[section].name+'详情'} footer={null} onCancel={()=>{setConfirming(false);setDetail(undefined);setGuide(undefined);setActionError('');}} width={640}>
      {detail&&<div className="biz-form">{errorBox}
        {guide?<><Button type="link" style={{justifySelf:'start',padding:0}} onClick={()=>setGuide(undefined)}>返回保单详情</Button><h3>{guide.product_name}</h3><ol>{guide.steps.map(s=><li key={s.title}><b>{s.title}</b><p>{s.description}</p></li>)}</ol>
          <h3>申请材料</h3>{guide.materials.map(m=><p key={m.name}>{m.required?'必需':'可选'} · {m.name}　{m.remark}</p>)}{guide.notes.map(n=><small key={n}>{n}</small>)}
          <Button href="/api/v1/claim-guides/application-form" icon={<DownloadOutlined/>}>下载理赔申请表</Button></>:
        <><div className="record-heading"><h2>{titleOf(detail)}</h2>{statusTag(current?.status || detail.status)}</div>
        {current?.simulatedAt && <div className="demo-receipt"><FileProtectOutlined/><div>
          <b>模拟支付成功 · 已投保</b>
          <small>仅在此浏览器中展示，未实际扣款或签发保单。</small>
        </div></div>}
        <div className="biz-offer"><span>{section==='plans'?'年缴预算':section==='claims'?'申请金额':section==='orders'?'订单总额':'保费'}</span><strong>{money(amountOf(detail))}</strong></div>
        <div className="biz-dl">{fields.map(([k,v])=><div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
        {(detail.summary||detail.description||detail.status_message)&&<p>{[detail.summary,detail.description,detail.status_message].filter(Boolean).join(' · ')}</p>}
        {detail.order_number && detail.items?.length===1 && productMap.get(Number(detail.items[0].product_id))?.insurer &&
          <small>承保公司 · {productMap.get(Number(detail.items[0].product_id))?.insurer}</small>}
        {(!detail.order_number || detail.items?.length!==1) && detail.items?.map((item,i)=><div className="biz-line" key={item.id||item.quote_id||i}><div><b>{productName(item)}</b>
          {item.recommendation_reason&&<small>{item.recommendation_reason}</small>}</div>
          {item.status==='insured'?statusTag('insured'):section==='plans'&&item.id&&<Button loading={busy} onClick={()=>modal.confirm({title:'确认将这一项标记为已投保？',content:'将更新方案状态，并生成教学保单。',okText:'确认投保',cancelText:'返回',onOk:()=>act(async()=>{
            setDetail(await business<Entry>(path+'/'+detail.id+'/items/'+item.id+'/insured','PATCH',undefined,true));reload(v=>v+1);setFeedback('投保状态已更新');
          })})}>标记已投保</Button>}</div>)}
        {section==='policies'&&!detail.simulatedAt&&<Button type="primary" loading={busy} onClick={()=>act(async()=>setGuide(await business<Guide>('/claim-guides/'+detail.id,'GET',undefined,true)))}>查看理赔指引</Button>}
        {section==='orders' && current?.simulatedAt && <Button type="primary" href="/account/policies">查看我的保单</Button>}
        {section==='orders'&&current?.status==='pending_payment'&&<div className="order-actions"><Button disabled={busy} onClick={()=>modal.confirm({title:'确认取消这笔订单？',okText:'取消订单',cancelText:'保留订单',onOk:()=>act(()=>cancelOrder(detail))})}>取消订单</Button>
          <Button type="primary" icon={<WalletOutlined aria-hidden/>} disabled={busy} onClick={()=>setConfirming(true)}>去支付</Button>
        </div>}</>}
      </div>}
    </Modal>
    <Modal open={confirming && current?.status==='pending_payment'} centered width={420}
      title="是否支付成功？" okText="支付成功" cancelText="未支付" onOk={paid} onCancel={()=>setConfirming(false)}>
      {current && <div className="biz-form demo-confirm">
        <div className="biz-offer"><span>{titleOf(current)}</span><strong>{money(current.total_premium)}</strong></div>
        <small>本次为模拟支付，确认后将在本机显示为已投保，不会实际扣款。</small>
      </div>}
    </Modal>
    <Modal open={creating} title="新建保障方案" footer={null} onCancel={()=>setCreating(false)}>
      <form className="biz-form" onSubmit={e=>{e.preventDefault();if(selected.length&&planName.trim())void act(savePlan);}}>
        {errorBox}<label>方案名称<input name="planName" autoComplete="off" required maxLength={120} value={planName} onChange={e=>setPlanName(e.target.value)} placeholder="例如家庭医疗与意外保障…"/></label>
        <label>组合产品<Select mode="multiple" aria-label="组合产品" placeholder="选择一款或多款产品…" optionFilterProp="label" value={selected} onChange={setSelected} options={products.map(p=>({value:p.id,label:p.name}))}/></label>
        {selected.map(id=><label key={id}>{products.find(p=>p.id===id)?.name} · 年预算（元）
        <input type="number" name={'budget-'+id} inputMode="decimal" autoComplete="off" min="0" step=".01" value={budgets[id]||''} placeholder="选填…" onChange={e=>setBudgets({...budgets,[id]:e.target.value})}/></label>)}
        <Button type="primary" htmlType="submit" disabled={!selected.length||!planName.trim()} loading={busy}>保存方案</Button>
      </form>
    </Modal>
  </section>
}
