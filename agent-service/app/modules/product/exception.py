from app.core.exception import AppException
class PRODUCT_NOT_FOUND_EXCEPTION(AppException):
    status_code = 404
    code = "PRODUCT_NOT_FOUND"
    message = "产品不存在"
class PRICING_SCHEMA_NOT_FOUND_EXCEPTION(AppException):
    status_code = 404
    code = "PRICING_SCHEMA_NOT_FOUND"
    message = "Pricing schema not found"
