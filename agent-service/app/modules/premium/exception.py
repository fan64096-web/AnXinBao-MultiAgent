
from app.core.exception import AppException

class INVALID_PRICING_PARAMS_EXCEPTION(AppException):
    status_code = 400
    code = "INVALID_PRICING_PARAMS"
    message = "试算参数不符合产品要求，请检查保障计划和保额等选项。"


class InvalidInsuredAge(AppException):
    status_code = 400
    code = "INVALID_INSURED_AGE"

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class PRICING_BINDING_NOT_FOUND_EXCEPTION(AppException):
    status_code = 404
    code = "PRICING_BINDING_NOT_FOUND"
    message = "产品没有生效中的试算绑定"
class MISSING_PRICING_PARAMS_Exception(AppException):
    status_code = 400
    code = "MISSING_PRICING_PARAMS"
    message = "缺少试算参数"
class POLICY_NOT_FOUND(AppException):
    status_code = 404
    code = "POLICY_NOT_FOUND"
    message = "保单未找到"
