import { useRef, useState } from 'react';
import { Alert, Button, Modal } from 'antd';
import { EyeInvisibleOutlined, EyeOutlined, LockOutlined, MailOutlined, UserOutlined } from '@ant-design/icons';
import { business, errorText, saveLogin, type LoginData } from '../../shared/api/businessClient';
import './loginBox.css';

type LoginProps = { onCancel: () => void; onSuccess: () => void };

export default function LoginBox({ onCancel, onSuccess }: LoginProps) {
  const [register, setRegister] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const usernameField = useRef<HTMLInputElement>(null);

  async function submit() {
    if (busy) return;
    if (!username.trim()) {
      setError('请输入用户名');
      usernameField.current?.focus();
      return;
    }
    setBusy(true);
    setError('');
    try {
      const credentials = {username:username.trim(), password};
      if (register) {
        await business('/auth/register', 'POST', {...credentials, email:email.trim()});
        setRegister(false);
      }
      const login = await business<LoginData>('/auth/login', 'POST', credentials);
      saveLogin(login);
      onSuccess();
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal rootClassName="account-access" open centered width={424} footer={null}
      onCancel={onCancel} closable={!busy} keyboard={!busy} maskClosable={!busy}
      afterOpenChange={open => { if (open) usernameField.current?.focus(); }}
      title={register ? '注册账号' : '账号登录'}>
      <form className="access-form" onSubmit={e => { e.preventDefault(); void submit(); }}>
        {error && <Alert message={error} role="alert" type="error" showIcon />}
        <div>
          <label htmlFor="access-username">用户名</label>
          <div className="access-field">
            <UserOutlined aria-hidden="true" />
            <input ref={usernameField} id="access-username" name="username" spellCheck={false}
              required autoComplete="username" placeholder="请输入用户名" value={username}
              onChange={e => setUsername(e.target.value)} />
          </div>
        </div>
        {register && <div>
          <label htmlFor="access-email">邮箱</label>
          <div className="access-field">
            <MailOutlined aria-hidden="true" />
            <input type="email" id="access-email" name="email" spellCheck={false} required
              autoComplete="email" placeholder="请输入邮箱地址" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
        </div>}
        <div>
          <label htmlFor="access-password">密码</label>
          <div className="access-field">
            <LockOutlined aria-hidden="true" />
            <input id="access-password" type={visible ? 'text' : 'password'} name="password"
              required minLength={register ? 6 : undefined} value={password}
              placeholder={register ? '至少 6 位' : '请输入密码'} autoComplete={register ? 'new-password' : 'current-password'}
              onChange={e => setPassword(e.target.value)} />
            <button type="button" aria-label={visible ? '隐藏密码' : '显示密码'} onClick={()=>setVisible(!visible)}>
              {visible ? <EyeOutlined /> : <EyeInvisibleOutlined />}
            </button>
          </div>
        </div>
        <Button type="primary" htmlType="submit" loading={busy}>{register ? '注册并登录' : '登录'}</Button>
        <div className="access-switch">
          {register ? '已有账号？' : '还没有账号？'}
          <button type="button" disabled={busy} onClick={()=>{
            setRegister(!register); setError(''); setVisible(false);
          }}>{register ? '返回登录' : '注册新账号'}</button>
        </div>
      </form>
    </Modal>
  );
}
