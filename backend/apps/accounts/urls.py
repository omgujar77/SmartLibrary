
from django.urls import path

from .views import (
    LoginView,
    RefreshTokenView,
    ProfileView,
    LibrarianCreateView,
    StudentRegistrationView,
    UserListView,
    UserDetailUpdateView,
    UserDeactivateView,
    UserReactivateView,
)


urlpatterns = [
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", RefreshTokenView.as_view(), name="token-refresh"),
    path("me/", ProfileView.as_view(), name="user-profile"),
    path("librarians/", LibrarianCreateView.as_view(), name="create-librarian"),
    path("register/", StudentRegistrationView.as_view(), name="student-register"),
    path("users/", UserListView.as_view(), name="user-list"),
    path("users/<int:pk>/", UserDetailUpdateView.as_view(), name="user-detail-update"),
    path("users/<int:pk>/deactivate/", UserDeactivateView.as_view(), name="user-deactivate"),
    path(
    "users/<int:pk>/reactivate/", UserReactivateView.as_view(),name="user-reactivate",),
]
