import re
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.premium.repository import PremiumRepository
from app.modules.premium.exception import MISSING_PRICING_PARAMS_Exception, INVALID_PRICING_PARAMS_EXCEPTION, InvalidInsuredAge
from datetime import datetime, timedelta, timezone
from uuid import uuid4
from decimal import Decimal, ROUND_HALF_UP
from app.modules.premium.models import PremiumQuote
from app.modules.premium.schemas import (
    PremiumBreakdownItem,
    PremiumCalculateRequest,
    PremiumCalculateResponse,
)

class PremiumService:
    def __init__(self, session:AsyncSession):
        self.session = session
        self.repository = PremiumRepository(session)
    async def find_active_pricing_service(self, product_id: int, scenario: str):
        pricing_config = await self.repository.find_active_pricing_config(product_id, scenario)
        if pricing_config is None:
            raise MISSING_PRICING_PARAMS_Exception()
        return pricing_config

    def calculate_annual_premium(self, answers, plan_code, schema_json, mock_config, target_group=None) -> Decimal:
        age = answers.get("insured.age")
        if age is None or age == "":
            raise InvalidInsuredAge("请填写被保险人年龄。")
        if type(age) is not int:
            raise InvalidInsuredAge("年龄请填写整数周岁。")

        # 试算按整周岁计；未满一周岁的最低出生天数另行提示。
        bands = mock_config["age_factor"]
        limits = next((f for f in schema_json["fields"] if f["key"] == "insured.age"), {})
        lo = max(min(x["min"] for x in bands), limits.get("min", 0))
        hi = min(max(x["max"] for x in bands), limits.get("max", 150))
        span = re.match(r"(\d+)\s*(天|周岁|岁)?\s*[-~至—–]\s*(\d+)\s*(?:周岁|岁)", target_group or "")
        if span:
            lo = max(lo, 0 if span[2] == "天" else int(span[1]))
            hi = min(hi, int(span[3]))
        if not lo <= age <= hi:
            start = f"{span[1]} 天" if span and span[2] == "天" and lo == 0 else str(lo)
            raise InvalidInsuredAge(f"该产品的投保年龄为 {start} 至 {hi} 周岁，您填写的年龄不符合要求。")

        # 1. 校验模板要求的答案。调用方已经处理了 plan_code 的默认值。
        values = {**answers, "plan_code": plan_code}

        for field in schema_json["fields"]:
            key = field["key"]
            value = values.get(key)

            # 年龄和免赔额都可能是 0，所以这里不能写 if not value
            if value is None or value == "":
                if field["required"]:
                    raise MISSING_PRICING_PARAMS_Exception()
                continue

            # select 的选项可能是 {"value": "female", "label": "女"}，
            # money 的选项可能直接是 300000；计划选项放在 plan_options 里。
            options = field.get("options", [])
            if "options_ref" in field:
                options = schema_json[field["options_ref"]]

            if options:
                allowed = [
                    option["value"] if isinstance(option, dict) else option
                    for option in options
                ]
                # 文档允许免赔额传 "10000" 或 10000，按模板值统一后再计算
                matched = next(
                    (option for option in allowed if str(option) == str(value)),
                    None,
                )
                if matched is None:
                    raise INVALID_PRICING_PARAMS_EXCEPTION()
                values[key] = matched

        # 2. 按计划取基础保费
        base_prices = mock_config["base_premium_by_plan"]
        if plan_code not in base_prices:
            raise INVALID_PRICING_PARAMS_EXCEPTION()

        premium = Decimal(str(base_prices[plan_code]))

        # 3. 按被保人年龄匹配一个区间，乘上年龄系数
        for band in bands:
            if band["min"] <= age <= band["max"]:
                premium *= Decimal(str(band["factor"]))
                break
        else:
            raise InvalidInsuredAge("当前年龄暂无可用费率，请核对被保险人年龄。")

        # 4. 每款产品只使用自己配置了的系数
        factor_fields = {
            "gender_factor": "insured.gender",
            "social_security_factor": "insured.social_security",
            "deductible_factor": "coverage.deductible",
            "occupation_factor": "insured.occupation_class",
        }

        for factor_name, answer_key in factor_fields.items():
            if factor_name in mock_config:
                answer_value = str(values[answer_key])
                factors = mock_config[factor_name]
                if answer_value not in factors:
                    raise INVALID_PRICING_PARAMS_EXCEPTION()
                premium *= Decimal(str(factors[answer_value]))

        # 5. 按保额比例调整，最后统一保留两位小数
        if mock_config.get("coverage_factor_enabled"):
            amount = Decimal(str(values["coverage.coverage_amount"]))
            unit = Decimal(str(mock_config["coverage_unit"]))
            premium = premium * amount / unit

        return premium.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    async def calculate_premium_service(self, request: PremiumCalculateRequest, user_id: int) -> PremiumCalculateResponse:
        async with self.session.begin():
            binding, template, adapter, target_group = await self.find_active_pricing_service(
                request.product_id, request.scenario
            )
            plan_code = request.answers.get("plan_code", "basic")
            annual_premium = self.calculate_annual_premium(
                request.answers, plan_code, template.schema_json, binding.mock_config, target_group
            )
            response = PremiumCalculateResponse(
                quote_id=uuid4(),
                product_id=request.product_id,
                plan_code=plan_code,
                pricing_mode="mock_adapter",
                annual_premium=annual_premium,
                payment_frequency="annual",
                breakdown=[
                    PremiumBreakdownItem(
                        item="main",
                        name=plan_code,
                        premium=annual_premium,
                        source={"adapter": adapter.insurer_code, "mode": "mock"},
                    )
                ],
                warnings=["本结果为教学模拟报价，实际保费以保险公司核保结果为准。"],
                expires_at=datetime.now(timezone.utc) + timedelta(days=1),
            )
            quote = PremiumQuote(
                id=response.quote_id,
                user_id=user_id,
                product_id=request.product_id,
                pricing_schema_id=template.id,
                schema_version=template.schema_version,
                adapter_id=adapter.id,
                request_params=request.model_dump(mode="json"),
                answers=request.answers,
                result=response.model_dump(mode="json"),
                total_premium=response.annual_premium,
                pricing_mode=response.pricing_mode,
                expires_at=response.expires_at,
            )
            await self.repository.write_premium_quote(quote)

            return response
