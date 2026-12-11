from app.core.exception import AppException


class UNAUTHORIZED_Exception(AppException):
    status_code = 401
    code = "UNAUTHORIZED"
    message = "缺少访问令牌，或令牌无效、已过期"


class INSURANCE_PLAN_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "INSURANCE_PLAN_NOT_FOUND"
    message = "保险计划未找到"
class PLAN_ITEM_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "PLAN_ITEM_NOT_FOUND"
    message = "方案项不存在或不属于指定方案"
