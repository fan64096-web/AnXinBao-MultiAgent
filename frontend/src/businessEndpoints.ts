export interface BusinessEndpoint {
  group: string;
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH';
  path: string;
  auth: boolean;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
}

export const endpoints: BusinessEndpoint[] = [
  { group: '认证', name: '用户注册', method: 'POST', path: '/auth/register', auth: false,
    body: {
      "username": "",
      "email": "",
      "password": ""
    } },
  { group: '认证', name: '用户登录', method: 'POST', path: '/auth/login', auth: false,
    body: {
      "username": "",
      "password": ""
    } },
  { group: '认证', name: '刷新 access token(选做)', method: 'POST', path: '/auth/refresh', auth: false },
  { group: '认证', name: '退出登录(选做)', method: 'POST', path: '/auth/logout', auth: false },
  { group: '产品', name: '查询产品列表', method: 'GET', path: '/products', auth: false, query: {"category":""} },
  { group: '产品', name: '查询推荐候选产品', method: 'GET', path: '/products/candidates', auth: false, query: {"categories":"medical,critical_illness","premium_min":"","limit_per_category":"5"} },
  { group: '产品', name: '查询产品详情', method: 'GET', path: '/products/{product_id}', auth: false },
  { group: '产品', name: '查询产品保费试算模板', method: 'GET', path: '/products/{product_id}/pricing-schema', auth: false },
  { group: '保费试算', name: 'mock 保费试算', method: 'POST', path: '/premium/calculate', auth: false,
    body: {
      "product_id": 2,
      "scenario": "premium_by_coverage",
      "answers": {
        "plan_code": "standard",
        "insured.age": 30,
        "insured.gender": "female",
        "insured.social_security": "yes",
        "coverage.coverage_amount": 300000,
        "coverage.payment_period": "20y",
        "coverage.coverage_period": "lifetime"
      }
    } },
  { group: '保险方案', name: '查询保险方案列表', method: 'GET', path: '/insurance-plans', auth: true },
  { group: '保险方案', name: '查询当前保险方案', method: 'GET', path: '/insurance-plans/current', auth: true },
  { group: '保险方案', name: '保存当前保险方案', method: 'PUT', path: '/insurance-plans/current', auth: true,
    body: {
      "plan_name": "个人基础保障方案",
      "summary": "优先补齐医疗、重疾和意外保障。",
      "budget_note": "预算为年缴参考，不代表真实报价。",
      "insured_profile": {
        "name": "张三",
        "age": 30,
        "occupation": "软件工程师",
        "budget": 8000
      },
      "items": [
        {
          "product_id": 6,
          "category": "medical",
          "priority": 1,
          "recommendation_reason": "用于覆盖大额住院医疗支出。",
          "annual_premium_budget": 1000
        }
      ]
    } },
  { group: '保险方案', name: '按 ID 查询保险方案', method: 'GET', path: '/insurance-plans/{plan_id}', auth: true },
  { group: '保险方案', name: '标记方案项已投保', method: 'PATCH', path: '/insurance-plans/{plan_id}/items/{item_id}/insured', auth: true },
  { group: '保单', name: '查询保单列表', method: 'GET', path: '/policies', auth: true, query: {"status":"active"} },
  { group: '保单', name: '查询保单详情', method: 'GET', path: '/policies/{policy_id}', auth: true },
  { group: '理赔', name: '查询理赔记录列表', method: 'GET', path: '/claims', auth: true, query: {"policy_id":"","status":""} },
  { group: '理赔', name: '查询理赔详情', method: 'GET', path: '/claims/{claim_id}', auth: true },
  { group: '理赔', name: '下载理赔申请表', method: 'GET', path: '/claim-guides/application-form', auth: false },
  { group: '理赔', name: '查询理赔指引', method: 'GET', path: '/claim-guides/{policy_id}', auth: true },
  { group: '订单', name: '查询订单列表', method: 'GET', path: '/orders', auth: true },
  { group: '订单', name: '创建订单', method: 'POST', path: '/orders', auth: true,
    body: {
      "quote_ids": [
        "4fdaeb2f-3b5e-4fd3-a5b0-4f2f1cfedc5b"
      ],
      "idempotency_key": "student-demo-001",
      "items": [
        {
          "quote_id": "4fdaeb2f-3b5e-4fd3-a5b0-4f2f1cfedc5b",
          "product_id": 2
        }
      ],
      "recommendation_snapshot": {
        "plan_name": "演示方案"
      }
    } },
  { group: '订单', name: '查询订单详情', method: 'GET', path: '/orders/{order_id}', auth: true },
  { group: '订单', name: '取消订单', method: 'POST', path: '/orders/{order_id}/cancel', auth: true },
];
