from django.contrib.auth import get_user_model
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import StudentProfile


User = get_user_model()


class AccountsSecurityTests(APITestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(
            username="superadmin",
            email="superadmin@example.com",
            password="StrongPassword123!",
            role=User.Role.SUPER_ADMIN,
        )
        self.super_admin_2 = User.objects.create_user(
            username="superadmin2",
            email="superadmin2@example.com",
            password="StrongPassword123!",
            role=User.Role.SUPER_ADMIN,
        )
        self.librarian = User.objects.create_user(
            username="librarian1",
            email="librarian1@example.com",
            password="StrongPassword123!",
            role=User.Role.LIBRARIAN,
        )
        self.student = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="StrongPassword123!",
            role=User.Role.STUDENT,
        )
        StudentProfile.objects.create(
            user=self.student,
            student_id="STU-ACC-001",
        )

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def test_login_refresh_rotation_and_blacklist(self):
        login_res = self.client.post(
            reverse("login"),
            {"username": "student1", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(login_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", login_res.data)
        self.assertIn("refresh", login_res.data)
        self.assertEqual(login_res.data["user"]["role"], User.Role.STUDENT)
        self.assertNotIn("password", login_res.data["user"])

        old_refresh = login_res.data["refresh"]
        refresh_res = self.client.post(
            reverse("token-refresh"),
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(refresh_res.status_code, status.HTTP_200_OK)
        self.assertIn("access", refresh_res.data)
        self.assertIn("refresh", refresh_res.data)
        self.assertNotEqual(refresh_res.data["refresh"], old_refresh)

        # Reusing rotated/blacklisted refresh token must fail
        reused = self.client.post(
            reverse("token-refresh"),
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(reused.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_inactive_user_login_and_invalid_credentials_rejected(self):
        self.student.is_active = False
        self.student.save(update_fields=["is_active"])

        res = self.client.post(
            reverse("login"),
            {"username": "student1", "password": "StrongPassword123!"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

        bad = self.client.post(
            reverse("login"),
            {"username": "superadmin", "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_student_registration_prevents_role_escalation_and_weak_pw(self):
        # Attempt to inject role=SUPER_ADMIN during registration
        reg_res = self.client.post(
            reverse("student-register"),
            {
                "username": "escalate_attempt",
                "email": "esc@example.com",
                "password": "StrongPassword123!",
                "student_id": "STU-ESC-001",
                "role": "SUPER_ADMIN",
            },
            format="json",
        )
        self.assertEqual(reg_res.status_code, status.HTTP_201_CREATED)
        created = User.objects.get(username="escalate_attempt")
        self.assertEqual(created.role, User.Role.STUDENT)

        # Weak password rejected
        weak_res = self.client.post(
            reverse("student-register"),
            {
                "username": "weakpw",
                "email": "weak@example.com",
                "password": "123",
                "student_id": "STU-WEAK-001",
            },
            format="json",
        )
        self.assertEqual(weak_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_profile_and_admin_endpoints_permissions_and_protection(self):
        self.authenticate_as(self.student)
        me_res = self.client.get(reverse("user-profile"))
        self.assertEqual(me_res.status_code, status.HTTP_200_OK)
        self.assertNotIn("password", me_res.data)
        self.assertEqual(
            self.client.patch(
                reverse("user-profile"), {"role": "SUPER_ADMIN"}, format="json"
            ).status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # Student and Librarian cannot access Super Admin user management
        for actor in [self.student, self.librarian]:
            self.authenticate_as(actor)
            self.assertEqual(
                self.client.get(reverse("user-list")).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    reverse("create-librarian"), {}, format="json"
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    reverse(
                        "user-deactivate", kwargs={"pk": self.student.id}
                    )
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Super Admin cannot deactivate self or another Super Admin
        self.authenticate_as(self.super_admin)
        self.assertEqual(
            self.client.post(
                reverse("user-deactivate", kwargs={"pk": self.super_admin.id})
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.post(
                reverse(
                    "user-deactivate", kwargs={"pk": self.super_admin_2.id}
                )
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(
            self.client.patch(
                reverse(
                    "user-detail-update", kwargs={"pk": self.super_admin_2.id}
                ),
                {"is_active": False},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Role cannot be escalated via AdminUserUpdateSerializer
        self.client.patch(
            reverse("user-detail-update", kwargs={"pk": self.student.id}),
            {"role": "SUPER_ADMIN", "first_name": "Updated"},
            format="json",
        )
        self.student.refresh_from_db()
        self.assertEqual(self.student.role, User.Role.STUDENT)
        self.assertEqual(self.student.first_name, "Updated")
