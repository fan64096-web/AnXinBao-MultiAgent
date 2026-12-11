from pydantic import Field, field_validator

from app.common.shemas import BaseSchema


class RegisterRequest(BaseSchema):
    """注册请求体"""

    username: str = Field(min_length=1, description="用户名")
    email: str = Field(pattern=r"@", description="邮箱，必须包含 @")
    password: str = Field(min_length=6, description="密码，至少 6 位")

    @field_validator("username")
    @classmethod
    def validate_username(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("用户名不能为空")
        return value


class UserResponse(BaseSchema):
    """响应中的用户信息"""

    id: int
    username: str
    email: str
    display_name: str | None


class RegisterResponse(BaseSchema):
    """注册成功响应体"""

    access_token: str
    token_type: str = "Bearer"
    user: UserResponse
class LoginRequest(BaseSchema):
    """登录请求体"""

    username: str = Field(description="用户名")
    password: str = Field(description="密码")
