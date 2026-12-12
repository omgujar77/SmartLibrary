from django.contrib.auth.password_validation import validate_password
from django.db import transaction

from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from apps.notifications.services import notify_student_welcome
from .models import User, StudentProfile, LibrarianProfile


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):

    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        token["username"] = user.username
        token["email"] = user.email
        token["role"] = user.role

        return token

    def validate(self, attrs):
        data = super().validate(attrs)

        data["user"] = {
            "id": self.user.id,
            "username": self.user.username,
            "email": self.user.email,
            "role": self.user.role,
            "first_name": self.user.first_name,
            "last_name": self.user.last_name,
        }

        return data


class StudentProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = StudentProfile
        exclude = ["user"]


class LibrarianProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = LibrarianProfile
        exclude = ["user"]


class UserProfileSerializer(serializers.ModelSerializer):
    student_profile = serializers.SerializerMethodField()
    librarian_profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "student_profile",
            "librarian_profile",
        ]

    def get_student_profile(self, obj):
        if obj.role == User.Role.STUDENT and hasattr(obj, "student_profile"):
            return StudentProfileSerializer(obj.student_profile).data

        return None

    def get_librarian_profile(self, obj):
        if obj.role == User.Role.LIBRARIAN and hasattr(obj, "librarian_profile"):
            return LibrarianProfileSerializer(obj.librarian_profile).data

        return None


class LibrarianCreateSerializer(serializers.ModelSerializer):
    employee_id = serializers.CharField(max_length=30)
    designation = serializers.CharField(max_length=100, required=False, allow_blank=True)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    joining_date = serializers.DateField(required=False, allow_null=True)

    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "employee_id",
            "designation",
            "phone",
            "address",
            "joining_date",
        ]
        read_only_fields = ["id"]

    def validate_employee_id(self, value):
        if LibrarianProfile.objects.filter(employee_id=value).exists():
            raise serializers.ValidationError(
                "This employee ID is already registered."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        employee_id = validated_data.pop("employee_id")
        designation = validated_data.pop("designation", "")
        phone = validated_data.pop("phone", "")
        address = validated_data.pop("address", "")
        joining_date = validated_data.pop("joining_date", None)
        password = validated_data.pop("password")

        librarian = User.objects.create_user(
            **validated_data,
            password=password,
            role=User.Role.LIBRARIAN,
        )

        LibrarianProfile.objects.create(
            user=librarian,
            employee_id=employee_id,
            designation=designation,
            phone=phone,
            address=address,
            joining_date=joining_date,
        )

        return librarian


class StudentRegistrationSerializer(serializers.ModelSerializer):
    student_id = serializers.CharField(max_length=30, write_only=True)
    department = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    course = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    year_of_study = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=1,
        max_value=10,
        write_only=True,
    )
    phone = serializers.CharField(
        max_length=15,
        required=False,
        allow_blank=True,
        write_only=True,
    )
    address = serializers.CharField(
        required=False,
        allow_blank=True,
        write_only=True,
    )
    enrollment_date = serializers.DateField(
        required=False,
        allow_null=True,
        write_only=True,
    )

    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
    )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "password",
            "first_name",
            "last_name",
            "student_id",
            "department",
            "course",
            "year_of_study",
            "phone",
            "address",
            "enrollment_date",
        ]
        read_only_fields = ["id"]

    def validate_student_id(self, value):
        if StudentProfile.objects.filter(student_id=value).exists():
            raise serializers.ValidationError(
                "This student ID is already registered."
            )
        return value

    @transaction.atomic
    def create(self, validated_data):
        student_id = validated_data.pop("student_id")
        department = validated_data.pop("department", "")
        course = validated_data.pop("course", "")
        year_of_study = validated_data.pop("year_of_study", None)
        phone = validated_data.pop("phone", "")
        address = validated_data.pop("address", "")
        enrollment_date = validated_data.pop("enrollment_date", None)
        password = validated_data.pop("password")

        student = User.objects.create_user(
            **validated_data,
            password=password,
            role=User.Role.STUDENT,
        )

        StudentProfile.objects.create(
            user=student,
            student_id=student_id,
            department=department,
            course=course,
            year_of_study=year_of_study,
            phone=phone,
            address=address,
            enrollment_date=enrollment_date,
        )

        notify_student_welcome(student)

        return student


class AdminUserUpdateSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "is_active",
        ]
        read_only_fields = [
            "id",
            "username",
            "role",
        ]

    def validate_is_active(self, value):
        request = self.context.get("request")
        if self.instance is not None and value is False:
            if request and self.instance.pk == request.user.pk:
                raise serializers.ValidationError(
                    "You cannot deactivate your own account."
                )
            if self.instance.role == User.Role.SUPER_ADMIN:
                raise serializers.ValidationError(
                    "Super Admin accounts cannot be deactivated."
                )
        return value
