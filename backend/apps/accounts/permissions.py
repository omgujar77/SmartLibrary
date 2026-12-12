
from rest_framework.permissions import BasePermission

from .models import User


class IsSuperAdmin(BasePermission):
    """
    Allows access only to Super Admin users.
    """

    message = "Only Super Admin users can access this resource."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.SUPER_ADMIN
        )


class IsLibrarian(BasePermission):
    """
    Allows access only to Librarian users.
    """

    message = "Only Librarian users can access this resource."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.LIBRARIAN
        )


class IsStudent(BasePermission):
    """
    Allows access only to Student users.
    """

    message = "Only Student users can access this resource."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == User.Role.STUDENT
        )


class IsSuperAdminOrLibrarian(BasePermission):
    """
    Allows access to Super Admin and Librarian users.
    """

    message = "Only Super Admin or Librarian users can access this resource."

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in [
                User.Role.SUPER_ADMIN,
                User.Role.LIBRARIAN,
            ]
        )
