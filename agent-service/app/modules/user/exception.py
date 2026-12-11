from app.core.exception import AppException


class USER_EMAIL_EXISTS_Exception(AppException):
    status_code = 409
    code = "USER_EXISTS"
    message = "用户邮箱已存在"

class INVALID_REGISTER_REQUEST_Exception(AppException):
    status_code = 400
    code = "INVALID_REGISTER_REQUEST"
    message = "无效的注册请求"
class USER_OR_PASSWORD_NOT_FOUND_Exception(AppException):
    status_code = 400
    code = "INVALID_CREDENTIALS"
    message = "用户名/邮箱或密码错误"
class INVALID_REGISTER_Token_Exception(AppException):
    status_code = 401
    code = "INVALID_REFRESH_TOKEN"
    message = "Refresh Token 缺失、无效或已过期"
class USER_NOT_FOUND_Exception(AppException):
    status_code = 404
    code = "USER_NOT_FOUND"
    message = "Refresh Token 对应用户不存在"
class INACTIVE_USER_Exception(AppException):
    status_code = 400
    code = "INACTIVE_USER"
    message = "用户已被停用"
