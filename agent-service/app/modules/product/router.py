from fastapi import APIRouter, Query
from fastapi.params import Depends
from sqlalchemy.ext.asyncio import AsyncSession
from decimal import Decimal

from app.modules.product.schemas import ProductResponse, ProductPricingSchemaResponse
from app.infra.database import get_session
from app.modules.product.service import ProductService

router = APIRouter(prefix="/api/v1/products",tags=["产品管理的相关接口"])
def get_product_service(session:AsyncSession = Depends(get_session)):
    service =  ProductService(session)
    yield service

@router.get("",response_model=list[ProductResponse])
async def list_products(
        category:str|None=None,
        service:ProductService = Depends(get_product_service)):
    return  await service.list_products(category)
@router.get("/candidates",response_model=list[ProductResponse])
async def list_candidates(
        categories:list[str]= Query(min_length=1),
        limit_per_category:int = 5,
        premium_min:Decimal|None=None,
        service:ProductService = Depends(get_product_service)):
    return  await service.list_categories(categories, limit_per_category, premium_min)
@router.get("/{product_id}",response_model=ProductResponse)
async def get_product(
        product_id:int,
        service:ProductService = Depends(get_product_service)):
    return  await service.get_product_service(product_id)
@router.get("/{product_id}/pricing-schema",response_model=ProductPricingSchemaResponse,response_model_exclude_unset=True)
async def get_product_pricing_schema(product_id: int,service: ProductService = Depends(get_product_service)):
    record = await service.get_product_pricing_schema_service(product_id)
    template = record.schema_json
    fields = []

    for template_field in template["fields"]:
        field = template_field.copy()

        if "options_ref" in field:
            field["options"] = template[field["options_ref"]]

        if field["type"] == "integer":
            field["type"] = "number"

        fields.append(field)
    return {
        "product_id": record.product_id,
        "scenario": record.scenario,
        "schema_version": record.schema_version,
        "schema": {
            "title": template["title"],
            "fields": fields,
        },
    }
