import { useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { business, errorText, saveLogin, type LoginData } from './businessClient';

export default function LoginBox({ close }: { close: () => void }) {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (register) {
        await business<LoginData>('/auth/register', 'POST', { username: username.trim(), email, password });
        setRegister(false);
      }
      const login = await business<LoginData>('/auth/login', 'POST', { username: username.trim(), password });
      saveLogin(login);
      close();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={register ? '注册安心保账号' : '登录安心保'} open centered onCancel={close} footer={null} width={410}>
      <form className="biz-form login-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
        {error && <Alert message={error} aria-live="polite" type="error" showIcon />}
        <label>用户名
          <input name="username" spellCheck={false} value={username} required autoComplete="username" placeholder="请输入用户名…" onChange={e => setUsername(e.target.value)} />
        </label>
        {register && <label>邮箱
          <input type="email" name="email" spellCheck={false} required autoComplete="email" placeholder="你的邮箱，例如 name@example.com…" value={email} onChange={e => setEmail(e.target.value)} />
        </label>}
        <label>密码
          <input type="password" name="password" required minLength={register ? 6 : undefined} value={password}
            placeholder={register ? '至少 6 位…' : '请输入密码…'} autoComplete={register ? 'new-password' : 'current-password'}
            onChange={e => setPassword(e.target.value)} />
        </label>
        <Button type="primary" htmlType="submit" loading={busy}>{register ? '注册并登录' : '登录'}</Button>
        <Button type="link" disabled={busy} onClick={() => { setRegister(!register); setError(''); }}>
          {register ? '使用已有账号登录' : '注册新账号'}
        </Button>
      </form>
    </Modal>
  );
}
