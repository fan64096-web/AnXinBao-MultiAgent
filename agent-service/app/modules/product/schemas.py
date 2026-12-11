from decimal import Decimal


from pydantic import Field

from app.common.shemas import BaseSchema


class PricingFormField(BaseSchema):
    key: str
    label: str
    type: str
    required: bool
    options: list[int | dict[str, str | int]] | None = None

class PricingForm(BaseSchema):
    title: str
    fields: list[PricingFormField]


class ProductPricingSchemaResponse(BaseSchema):
    product_id: int
    scenario: str
    schema_version: str
    form_schema: PricingForm = Field(alias="schema")
class ProductResponse(BaseSchema):
    """保险产品响应结果"""

    id: int
    name: str
    clause_name: str
    category: str
    insurer: str
    image_url: str
    description: str
    min_premium: Decimal | None
    max_premium: Decimal | None
    target_group: str | None
    highlights: list[str]
    status: str
