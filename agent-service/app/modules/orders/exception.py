from app.core.exception import AppException


class QuoteNotFoundException(AppException):
    status_code = 404
    code = "QUOTE_NOT_FOUND"
    message = "请求中引用的报价不存在或不可用"


class OrderConflictException(AppException):
    status_code = 409
    code = "ORDER_CONFLICT"
    message = "订单提交标识已被使用"

class ORDER_NOT_FOUND_EXCEPTION(AppException):
    status_code = 404
    code = "ORDER_NOT_FOUND"
    message = "订单不存在或不属于当前用户"
