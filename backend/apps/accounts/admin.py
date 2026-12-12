
from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User, StudentProfile, LibrarianProfile


@admin.register(User)
class CustomUserAdmin(UserAdmin):

    list_display = (
        "username",
        "email",
        "role",
        "is_active",
        "is_staff",
    )

    list_filter = (
        "role",
        "is_active",
        "is_staff",
    )

    search_fields = (
        "username",
        "email",
    )

    fieldsets = UserAdmin.fieldsets + (
        ("Library Role", {
            "fields": ("role",)
        }),
    )

    add_fieldsets = UserAdmin.add_fieldsets + (
        ("Additional Information", {
            "fields": ("email", "role")
        }),
    )


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):

    list_display = (
        "student_id",
        "user",
        "department",
        "course",
        "year_of_study",
    )

    search_fields = (
        "student_id",
        "user__username",
    )


@admin.register(LibrarianProfile)
class LibrarianProfileAdmin(admin.ModelAdmin):

    list_display = (
        "employee_id",
        "user",
        "designation",
        "joining_date",
    )

    search_fields = (
        "employee_id",
        "user__username",
    )
