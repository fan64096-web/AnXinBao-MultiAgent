import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, Spin } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import App from './App';
import './styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#16594d',
          colorInfo: '#16594d',
          colorSuccess: '#23705a',
          colorText: '#193b34',
          colorTextSecondary: '#60756f',
          colorBorder: '#d3e0db',
          colorLink: '#16594d',
          borderRadius: 10,
          controlHeight: 42,
          colorTextPlaceholder: '#6d8079',
          colorPrimaryHover: '#10483f',
          colorPrimaryActive: '#0b3d35',
          colorLinkHover: '#0e433a',
          borderRadiusLG: 16,
          fontFamily: '"Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif',
        },
        components: {
          Button: { primaryShadow: '0 3px 10px #15393216', defaultShadow: '0 1px 3px #15393208', fontWeight: 500 },
          Modal: { titleFontSize: 20 },
          Switch: { colorPrimaryHover: '#23705a' },
        },
      }}
    >
      <a className="skip-link" href="#main-content">跳到主要内容</a>
      <React.Suspense fallback={<Spin fullscreen tip="正在加载…" />}>
        <App />
      </React.Suspense>
    </ConfigProvider>
  </React.StrictMode>,
);
