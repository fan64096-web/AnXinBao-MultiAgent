import {
  ArrowLeftOutlined,
  CheckCircleOutlined,
  FileTextOutlined,
  HeartOutlined,
  IdcardOutlined,
  PayCircleOutlined,
} from '@ant-design/icons';
import { Alert, Button, Steps } from 'antd';
import { useEffect, useState } from 'react';

import { Brand } from '../../shared/ui/Brand';
import { markPlanItemInsured } from '../../shared/api/api';
import { business, BusinessError } from '../../shared/api/businessClient';
import type { AuthSession, Product } from '../../shared/model/types';

interface ApplicationPageProps {
  session: AuthSession;
  onBack: () => void;
  onSessionExpired: () => void;
}

const APPLICATION_STEPS = [
  { title: '保费试算', icon: <PayCircleOutlined /> },
  { title: '客户告知', icon: <FileTextOutlined /> },
  { title: '健康告知', icon: <HeartOutlined /> },
  { title: '保单信息', icon: <IdcardOutlined /> },
  { title: '确认支付', icon: <CheckCircleOutlined /> },
];

const stepNotes = [
  '本步仅演示试算流程，无需填写年龄或保额。',
  '投保前需了解保障范围、责任免除和等待期。本步仅演示告知流程。',
  '本步模拟健康告知，无需填写个人健康信息。',
  '请核对上方的产品名称和保险公司。演示无需提交证件信息。',
  '确认后，方案中的这项保障将标记为已投保，不会实际扣款。',
];

export function ApplicationPage({ session, onBack, onSessionExpired }: ApplicationPageProps) {
  const params = new URLSearchParams(window.location.search);
  const productId = params.get('product_id');
  const planId = params.get('plan_id');
  const itemId = params.get('item_id');
  const [currentStep, setCurrentStep] = useState(0);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [product, setProduct] = useState<Product>();
  useEffect(() => {
    if (!productId || !/^\d+$/.test(productId)) return;
    let active = true;
    business<Product>('/products/' + productId)
      .then(value => { if (active) setProduct(value); })
      .catch(() => { if (active) setProduct(undefined); });
    return () => { active = false; };
  }, [productId]);

  async function pay() {
    if (!planId || !itemId || paying || paid) return;
    setPaying(true);
    setError(null);
    try {
      await markPlanItemInsured(planId, itemId);
      setPaid(true);
    } catch (reason) {
      if (reason instanceof BusinessError && reason.status === 401) {
        onSessionExpired();
        return;
      }
      setError(reason instanceof Error ? reason.message : '支付失败，请稍后重试');
    } finally {
      setPaying(false);
    }
  }

  const isLastStep = currentStep === APPLICATION_STEPS.length - 1;

  return (
    <div className="application-page">
      <header className="advisor-header">
        <Brand context="投保流程" />
        <div>
          <span>{session.user.displayName || session.user.username}</span>
          <Button icon={<ArrowLeftOutlined />} onClick={onBack}>返回顾问</Button>
        </div>
      </header>

      <main className="application-shell" id="main-content" tabIndex={-1}>
        <section className="application-header">
          <div>
            <span>投保演示</span>
            <h1>{product?.name || (productId ? '产品编号 ' + productId : '未选择产品')}</h1>
            <p>{product?.insurer && product.insurer + ' · '}模拟投保，不产生真实保单或扣款。</p>
          </div>
        </section>

        <section className="application-flow">
          <Steps responsive={false} current={paid ? APPLICATION_STEPS.length : currentStep} items={APPLICATION_STEPS} />
          <div className="compact-progress" role="progressbar" aria-label="投保进度" aria-valuenow={currentStep + 1} aria-valuemin={1} aria-valuemax={APPLICATION_STEPS.length}>
            {APPLICATION_STEPS.map((step, i) => (
              <span key={step.title} className={paid || i <= currentStep ? 'is-done' : ''} />
            ))}
          </div>
          {error ? <Alert showIcon type="error" message={error} /> : null}
          {paid ? (
            <Alert
              showIcon
              type="success"
              message="模拟投保成功"
              description="可在理赔演示中查看这份模拟保单。"
            />
          ) : (
            <div className="application-step-body">
              <h2 aria-live="polite">{APPLICATION_STEPS[currentStep].title}<small>第 {currentStep + 1} 步，共 {APPLICATION_STEPS.length} 步</small></h2>
              <p>{stepNotes[currentStep]}</p>
              {!planId || !itemId ? (
                <Alert
                  showIcon
                  type="warning"
                  message="缺少方案项信息"
                  description="请从智能顾问提供的保险方案中选择产品，再进入投保流程。"
                />
              ) : null}
              <div className="application-actions">
                {currentStep > 0 ? (
                  <Button disabled={paying} onClick={() => setCurrentStep((step) => step - 1)}>上一步</Button>
                ) : null}
                {isLastStep ? (
                  <Button
                    type="primary"
                    icon={<PayCircleOutlined />}
                    loading={paying}
                    disabled={!planId || !itemId}
                    onClick={() => void pay()}
                  >
                    模拟支付
                  </Button>
                ) : (
                  <Button type="primary" onClick={() => setCurrentStep((step) => step + 1)}>
                    下一步
                  </Button>
                )}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
