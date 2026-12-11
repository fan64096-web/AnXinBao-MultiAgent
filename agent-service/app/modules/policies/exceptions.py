from app.core.exception import AppException


class POLICY_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "POLICY_NOT_FOUND"
    message = "保单不存在或不属于当前用户"
