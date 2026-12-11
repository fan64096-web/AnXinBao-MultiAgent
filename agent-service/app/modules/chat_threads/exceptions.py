from app.core.exception import AppException


class ChatThreadNotFoundException(AppException):
    status_code = 404
    code = "CHAT_THREAD_NOT_FOUND"
    message = "会话不存在或者用户错误"
