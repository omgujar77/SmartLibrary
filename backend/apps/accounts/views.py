from django.db.models import ProtectedError
from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework import status
from rest_framework.views import APIView

from .serializers import AdminUserUpdateSerializer
from rest_framework import filters, generics
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated, AllowAny

from .models import User
from .pagination import UserPagination
from .permissions import IsSuperAdmin

from .serializers import (
    LibrarianCreateSerializer,
    StudentRegistrationSerializer,
    CustomTokenObtainPairSerializer,
    UserProfileSerializer,
)

from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)


class LoginView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class RefreshTokenView(TokenRefreshView):
    pass


class ProfileView(generics.RetrieveAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class LibrarianCreateView(generics.CreateAPIView):
    serializer_class = LibrarianCreateSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]


class StudentRegistrationView(generics.CreateAPIView):
    serializer_class = StudentRegistrationSerializer
    permission_classes = [AllowAny]


class UserListView(generics.ListAPIView):
    serializer_class = UserProfileSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    pagination_class = UserPagination
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]

    search_fields = ['username', 'email', 'first_name', 'last_name']
    ordering_fields = ['username', 'date_joined']
    ordering = ['-date_joined']

    def get_queryset(self):
        return User.objects.all()


class UserDetailUpdateView(generics.RetrieveUpdateDestroyAPIView):
    queryset = User.objects.select_related(
        "student_profile",
        "librarian_profile",
    )
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    serializer_class = AdminUserUpdateSerializer
    lookup_field = "pk"
    http_method_names = ["get", "patch", "delete", "head", "options"]
    
    def get_serializer_class(self):
        if self.request.method == "GET":
            return UserProfileSerializer

        return AdminUserUpdateSerializer

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()

        if user.pk == request.user.pk:
            return Response(
                {"detail": "You cannot delete your own account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            username = user.username
            user.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "Cannot delete this user because they have existing "
                        "library records (loans, fines, or reservations). "
                        "Deactivate the account instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"message": f"User '{username}' deleted successfully."},
            status=status.HTTP_200_OK,
        )


class UserDeactivateView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)

        if user.pk == request.user.pk:
            return Response(
                {"detail": "You cannot deactivate your own account."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.role == User.Role.SUPER_ADMIN:
            return Response(
                {"detail": "Super Admin accounts cannot be deactivated through this API."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not user.is_active:
            return Response(
                {"detail": "This account is already deactivated."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.is_active = False
        user.save(update_fields=["is_active"])

        return Response(
            {
                "message": "User account deactivated successfully.",
                "user_id": user.id,
                "username": user.username,
                "is_active": user.is_active,
            },
            status=status.HTTP_200_OK,
        )


class UserReactivateView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        user = get_object_or_404(User, pk=pk)

        if user.role == User.Role.SUPER_ADMIN:
            return Response(
                {
                    "detail": "Super Admin accounts cannot be reactivated through this API."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.is_active:
            return Response(
                {"detail": "This account is already active."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user.is_active = True
        user.save(update_fields=["is_active"])

        return Response(
            {
                "message": "User account reactivated successfully.",
                "user_id": user.id,
                "username": user.username,
                "is_active": user.is_active,
            },
            status=status.HTTP_200_OK,
        )
    