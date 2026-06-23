from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel


class Role(StrEnum):
    super_admin = "Super Admin"
    admin = "Admin"
    sales = "Sales Team"
    operations = "Operations Team"
    accounts = "Accounts Team"
    supplier = "Supplier"
    customer = "Customer"


class Principal(BaseModel):
    user_id: UUID | None = None
    agency_id: UUID | None = None
    roles: list[Role] = []
    permissions: set[str] = set()


def require_permission(principal: Principal, permission: str) -> None:
    if Role.super_admin in principal.roles:
        return
    if permission not in principal.permissions:
        raise PermissionError(f"Missing permission: {permission}")
