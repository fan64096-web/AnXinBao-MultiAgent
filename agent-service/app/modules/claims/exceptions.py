from app.core.exception import AppException


class CLAIM_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "CLAIM_NOT_FOUND"
    message = "理赔记录不存在或不属于当前用户"
class ApplicationFormNotFoundException(AppException):
    status_code = 404
    code = "APPLICATION_FORM_NOT_FOUND"
    message = "理赔申请表文件不存在"
class POLICY_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "POLICY_NOT_FOUND"
    message = "保单不存在或不属于当前用户"
