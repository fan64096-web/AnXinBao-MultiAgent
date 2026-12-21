import React from 'react';
import ReactDOM from 'react-dom/client';
import { ConfigProvider, Spin } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import 'antd/dist/reset.css';
import App from './app/App';
import './styles/styles.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#164fc5',
          colorInfo: '#164fc5',
          colorSuccess: '#23705a',
          colorText: '#132640',
          colorTextSecondary: '#53647a',
          colorBorder: '#d3e0db',
          colorLink: '#164fc5',
          borderRadius: 7,
          controlHeight: 42,
          colorTextPlaceholder: '#6d8079',
          colorPrimaryHover: '#103891',
          colorPrimaryActive: '#102f68',
          colorLinkHover: '#103891',
          borderRadiusLG: 10,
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
