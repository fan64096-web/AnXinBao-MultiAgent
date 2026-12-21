SET ROLE insurance;
-- 保险智管家教学演示：只补齐缺失的试算模板，不改动已启用的产品。
-- 以下选项、保额及系数均为模拟数据，非保险公司费率或核保规则。
BEGIN;
SET LOCAL lock_timeout = '5s';
LOCK TABLE product_pricing_schemas, product_pricing_bindings, insurer_api_adapters IN SHARE ROW EXCLUSIVE MODE;

DO $seed$
DECLARE
  r record;
  p products%ROWTYPE;
  adapter uuid;
  template uuid;
  fields jsonb;
  mapping jsonb;
  config jsonb;
  plans jsonb := '[{"value":"basic","label":"基础版（模拟）"},{"value":"plus","label":"升级版（模拟）"}]';
BEGIN
  FOR r IN SELECT * FROM (VALUES
    -- 产品、名称、适配器、年龄上下限、分段、年龄系数、升级版倍数、保额选项
    (1,'达尔文宝贝计划12号','mock_trustlife',0,17,6,1.15,1.35,'[300000,500000,1000000]'),
    (3,'复星联合医联有盟重疾险','mock_fosun',18,59,40,1.12,1.10,'[300000,350000]'),
    (4,'复星联合星相守2号长期医疗险（个人版）','mock_fosun',1,55,30,1.60,1.40,'[1000000,2000000]'),
    (5,'复星联合星相守2号长期医疗险（转保版）','mock_fosun',1,70,40,1.85,1.45,'[1000000,2000000]'),
    (7,'中英人寿福满佳C款（悦享版）','mock_aviva',0,57,35,1.20,1.30,'[100000,200000,300000]'),
    (8,'太保福有余2025','mock_cpic_life',0,68,40,1.30,1.25,'[100000,200000,300000]'),
    (9,'新华人寿E增福优享版','mock_nci',0,70,45,1.35,1.20,'[100000,200000,300000]'),
    (11,'太平洋小蜜蜂6号玫瑰版综合意外险','mock_cpci',18,50,40,1.10,1.15,'[300000,500000]'),
    (12,'人保小学童2号Pro学平险','mock_picc',3,24,17,1.05,1.10,'[100000,120000]')
  ) AS spec(pid, expected, provider, lo, hi, cut, age_multiplier, upgrade, amounts)
  LOOP
    SELECT * INTO STRICT p FROM products WHERE id=r.pid;
    IF p.name IS DISTINCT FROM r.expected OR p.min_premium IS NULL OR p.min_premium<=0 THEN
      RAISE EXCEPTION 'Unexpected catalog data for product %',r.pid;
    END IF;
    IF EXISTS(SELECT 1 FROM product_pricing_schemas WHERE product_id=p.id AND status='active') THEN
      CONTINUE;
    END IF;

    INSERT INTO insurer_api_adapters(id,insurer_code,adapter_type,adapter_name,config,status)
      VALUES (gen_random_uuid(),r.provider,'mock',p.insurer||' mock 试算适配器','{}','active')
      ON CONFLICT(insurer_code) DO NOTHING;
    SELECT id INTO STRICT adapter FROM insurer_api_adapters
      WHERE insurer_code=r.provider AND status='active' AND adapter_type='mock';

    fields := jsonb_build_array(
      '{"key":"plan_code","label":"保障计划","type":"plan_select","required":true,"options_ref":"plan_options"}'::jsonb,
      jsonb_build_object('key','insured.age','label',format('被保人年龄（%s–%s 周岁）',r.lo,r.hi),
        'type','integer','required',true,'min',r.lo,'max',r.hi)
    );
    mapping := '{"plan_code":"packageCode","insured.age":"age","coverage.coverage_amount":"sumInsured"}';
    config := jsonb_build_object(
      'base_premium_by_plan',jsonb_build_object('basic',p.min_premium,'plus',round(p.min_premium*r.upgrade,2)),
      'age_factor',jsonb_build_array(
        jsonb_build_object('min',r.lo,'max',r.cut,'factor',1),
        jsonb_build_object('min',r.cut+1,'max',r.hi,'factor',r.age_multiplier)),
      'coverage_unit',r.amounts::jsonb->0,'coverage_factor_enabled',true
    );

    IF p.category IN ('critical_illness','life') THEN
      fields := fields || '[{"key":"insured.gender","label":"被保人性别","type":"select","required":true,
        "options":[{"value":"female","label":"女"},{"value":"male","label":"男"}]}]'::jsonb;
      mapping := mapping || '{"insured.gender":"gender"}'::jsonb;
      config := config || '{"gender_factor":{"female":1,"male":1.08}}'::jsonb;
    ELSIF p.category='medical' THEN
      fields := fields || '[
        {"key":"insured.social_security","label":"是否有社保","type":"select","required":true,
          "options":[{"value":"yes","label":"有"},{"value":"no","label":"无"}]},
        {"key":"coverage.deductible","label":"免赔额（元）","type":"money","required":true,"options":[10000,0]}
      ]'::jsonb;
      mapping := mapping || '{"insured.social_security":"hasSocialSecurity","coverage.deductible":"deductible"}'::jsonb;
      config := config || '{"social_security_factor":{"yes":1,"no":1.3},"deductible_factor":{"10000":1,"0":1.5}}'::jsonb;
    ELSIF p.id=11 THEN
      fields := fields || '[{"key":"insured.occupation_class","label":"职业类别","type":"select","required":true,
        "options":[{"value":"1-2","label":"1–2 类"},{"value":"3","label":"3 类"}]}]'::jsonb;
      mapping := mapping || '{"insured.occupation_class":"occupationClass"}'::jsonb;
      config := config || '{"occupation_factor":{"1-2":1,"3":1.2}}'::jsonb;
    END IF;
    fields := fields || jsonb_build_array(jsonb_build_object(
      'key','coverage.coverage_amount','label','基本保额（元）','type','money','required',true,'options',r.amounts::jsonb));

    template := gen_random_uuid();
    INSERT INTO product_pricing_schemas(id,product_id,scenario,schema_version,schema_json,status,activated_at)
    VALUES (template,p.id,'premium_by_coverage','demo-catalog.v1',
      jsonb_build_object('title',p.name||'教学模拟试算','fields',fields,'plan_options',plans,'rules','[]'::jsonb),
      'active',CURRENT_TIMESTAMP);
    INSERT INTO product_pricing_bindings(id,product_id,pricing_schema_id,adapter_id,external_product_code,
      api_code,field_mapping,response_mapping,mock_config,status)
    VALUES (gen_random_uuid(),p.id,template,adapter,'DEMO_CATALOG_'||p.id,'mock_premium_trial_v1',
      mapping,'{}',config,'active');
  END LOOP;

  IF EXISTS (
    SELECT 1 FROM products catalog WHERE catalog.id BETWEEN 1 AND 12 AND (
      (SELECT count(*) FROM product_pricing_schemas s WHERE s.product_id=catalog.id AND s.status='active')<>1
      OR (SELECT count(*) FROM product_pricing_bindings b
          JOIN product_pricing_schemas s ON s.id=b.pricing_schema_id AND s.product_id=b.product_id
          JOIN insurer_api_adapters a ON a.id=b.adapter_id
          WHERE b.product_id=catalog.id AND s.scenario='premium_by_coverage'
          AND s.status='active' AND b.status='active' AND a.status='active' AND a.adapter_type='mock')<>1
    )
  ) THEN RAISE EXCEPTION 'Incomplete or ambiguous demo pricing configuration'; END IF;
END
$seed$;
COMMIT;
