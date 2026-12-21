import { useEffect, useState } from 'react';
import { Alert, Button, Card, Input, Space, Tag } from 'antd';
import { ArrowLeftOutlined, SendOutlined } from '@ant-design/icons';
import { Brand } from '../../shared/ui/Brand';
import { API_BASE } from '../../shared/api/api';
import { endpoints, type BusinessEndpoint } from './businessEndpoints';

type Outcome = { ok: boolean; status: string; url: string; text: string; file?: Blob };
const groups = [...new Set(endpoints.map(endpoint => endpoint.group))];

function PdfDownload({ file }: { file: Blob }) {
  const [link, setLink] = useState('');
  useEffect(() => {
    const url = URL.createObjectURL(file);
    setLink(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return <a href={link} download="claim-application-form.pdf">下载本次返回的 PDF</a>;
}

function RequestForm({ endpoint, token, setToken, outcome, report }: {
  endpoint: BusinessEndpoint;
  token: string;
  setToken: (value: string) => void;
  outcome?: Outcome;
  report: (value: Outcome) => void;
}) {
  const pathKeys = [...endpoint.path.matchAll(/\{(\w+)\}/g)].map(match => match[1]);
  const [fields, setFields] = useState<Record<string, string>>(endpoint.query ?? {});
  const [body, setBody] = useState(JSON.stringify(endpoint.body, null, 2) ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function send() {
    setError('');
    let url = API_BASE + endpoint.path;
    for (const key of pathKeys) {
      const value = fields[key]?.trim();
      if (!value || value === '.' || value === '..') {
        setError('请填写有效的 ' + key);
        return;
      }
      url = url.replace('{' + key + '}', encodeURIComponent(value));
    }
    const params = new URLSearchParams();
    for (const key of Object.keys(endpoint.query ?? {})) {
      const values = key === 'categories' ? fields[key].split(/[,，]/) : [fields[key]];
      for (const value of values) {
        if (value.trim()) params.append(key, value.trim());
      }
    }
    if (params.size) url += '?' + params.toString();
    const headers = new Headers();
    if (endpoint.auth && token.trim()) headers.set('Authorization', 'Bearer ' + token.trim());
    if (endpoint.body) {
      try { JSON.parse(body); } catch { setError('请求体不是有效的 JSON，请检查引号和逗号。'); return; }
      headers.set('Content-Type', 'application/json');
    }
    setBusy(true);
    try {
      const res = await fetch(url, {
        method: endpoint.method, headers, credentials: 'include',
        body: endpoint.body ? body : undefined,
      });
      const status = 'HTTP ' + res.status;
      const type = res.headers.get('content-type') ?? '';
      if (res.ok && endpoint.path === '/claim-guides/application-form' && type.includes('application/pdf')) {
        const file = await res.blob();
        report({ ok: true, status, url, file, text: 'application/pdf · ' + file.size + ' 字节' });
        return;
      }
      const raw = await res.text();
      let display = raw || '（空响应体）';
      let expectedFormat = true;
      try {
        const data = JSON.parse(raw);
        display = JSON.stringify(data, null, 2);
        if (res.ok && ['/auth/register', '/auth/login', '/auth/refresh'].includes(endpoint.path) &&
            typeof data?.access_token === 'string') setToken(data.access_token);
        if (endpoint.path === '/claim-guides/application-form') expectedFormat = false;
      } catch {
        expectedFormat = false;
      }
      if (res.ok && endpoint.path === '/auth/logout') setToken('');
      report({ ok: res.ok && expectedFormat, status, url,
        text: res.ok && !expectedFormat ? '响应格式与文档不符。\n' + display : display });
    } catch (reason) {
      report({ ok: false, status: '网络错误', url, text: String(reason) });
    } finally {
      setBusy(false);
    }
  }

  return <Card title={endpoint.name}>
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <code>{endpoint.method} {API_BASE}{endpoint.path}</code>
      {endpoint.auth && <span>{token ? '将携带 Bearer token' : '当前未登录，可直接测试未认证响应'}</span>}
      {[...pathKeys, ...Object.keys(endpoint.query ?? {})].map(key => <label key={key}>
        {key} {key === 'categories' ? '（多个分类用逗号隔开）' : ''}
        <Input name={key} autoComplete="off" spellCheck={false} value={fields[key] ?? ''} placeholder={pathKeys.includes(key) ? '输入列表接口返回的 ID…' : '可留空…'}
          onChange={event => setFields({ ...fields, [key]: event.target.value })} />
      </label>)}
      {endpoint.body && <label>请求体 JSON（可编辑）
        <Input.TextArea name="requestBody" autoComplete="off" spellCheck={false} rows={10} value={body} onChange={event => setBody(event.target.value)} />
      </label>}
      {error && <Alert type="warning" message={error} />}
      <Button icon={<SendOutlined />} type="primary" loading={busy} onClick={send}>发送请求</Button>
      {outcome && <div aria-live="polite">
        <Tag color={outcome.ok ? 'green' : 'red'}>{outcome.status}</Tag>
        <code style={{ overflowWrap: 'anywhere' }}>{endpoint.method} {outcome.url}</code>
        <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', maxHeight: 420, overflow: 'auto' }}>{outcome.text}</pre>
        {outcome.file && <PdfDownload file={outcome.file} />}
      </div>}
    </Space>
  </Card>;
}

export function BusinessLab() {
  const [selected, setSelected] = useState(4);
  const [token, setToken] = useState('');
  const [results, setResults] = useState<Record<number, Outcome>>({});
  const endpoint = endpoints[selected];
  return <>
    <header className="advisor-header">
      <Brand />
      <Button icon={<ArrowLeftOutlined />} href="/">返回商城</Button>
    </header>
    <main className="business-lab" id="main-content" tabIndex={-1}>
    <h1>接口工作台</h1>
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <label>接口
        <select name="endpoint" value={selected}
          onChange={event => setSelected(Number(event.target.value))}>
          {groups.map(group => <optgroup key={group} label={group}>
            {endpoints.map((item, index) => item.group === group && <option key={index} value={index}>
              {item.name} · {results[index] ? results[index].status + (results[index].ok ? ' 成功' : ' 异常') : '未测试'}
            </option>)}
          </optgroup>)}
        </select>
      </label>
      <label>Access token（登录后自动填入，也可粘贴）
        <Input.Password name="accessToken" value={token} onChange={event => setToken(event.target.value)} autoComplete="off" />
      </label>
      <RequestForm key={selected} endpoint={endpoint} token={token} setToken={setToken}
        outcome={results[selected]} report={value => setResults(previous => ({ ...previous, [selected]: value }))} />
    </Space>
  </main></>;
}
