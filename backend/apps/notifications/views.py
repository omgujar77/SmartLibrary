from django.db.models import Count, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Notification
from .pagination import NotificationPagination
from .serializers import (
    NotificationPreferenceSerializer,
    NotificationSerializer,
)
from .services import get_or_create_notification_preferences


class MyNotificationListView(generics.ListAPIView):
    serializer_class = NotificationSerializer
    pagination_class = NotificationPagination
    permission_classes = [IsAuthenticated]
    filter_backends = [filters.OrderingFilter]
    ordering_fields = ["created_at"]
    ordering = ["-created_at"]

    def get_queryset(self):
        queryset = Notification.objects.filter(recipient=self.request.user)

        is_read = self.request.query_params.get("is_read")
        if is_read is not None:
            normalized = is_read.strip().lower()
            if normalized in ["true", "1"]:
                queryset = queryset.filter(is_read=True)
            elif normalized in ["false", "0"]:
                queryset = queryset.filter(is_read=False)
            else:
                raise ValidationError({
                    "is_read": "Must be 'true' or 'false'."
                })

        notification_type = self.request.query_params.get("notification_type")
        if notification_type:
            if notification_type not in Notification.NotificationType.values:
                raise ValidationError({
                    "notification_type": "Invalid notification type."
                })
            queryset = queryset.filter(notification_type=notification_type)

        return queryset


class NotificationDetailDeleteView(generics.RetrieveDestroyAPIView):
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        obj = get_object_or_404(Notification, pk=self.kwargs["pk"])
        if obj.recipient_id != self.request.user.id:
            raise PermissionDenied(
                "You do not have permission to access this notification."
            )
        return obj


class UnreadNotificationCountView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        unread_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False,
        ).count()
        return Response(
            {"unread_count": unread_count},
            status=status.HTTP_200_OK,
        )


class MarkNotificationReadView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, pk):
        notification = get_object_or_404(Notification, pk=pk)
        if notification.recipient_id != request.user.id:
            raise PermissionDenied(
                "You do not have permission to modify this notification."
            )

        if not notification.is_read:
            notification.is_read = True
            notification.read_at = timezone.now()
            notification.save(update_fields=["is_read", "read_at"])

        return Response(
            NotificationSerializer(notification).data,
            status=status.HTTP_200_OK,
        )


class MarkAllNotificationsReadView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        now = timezone.now()
        updated_count = Notification.objects.filter(
            recipient=request.user,
            is_read=False,
        ).update(is_read=True, read_at=now)

        return Response(
            {
                "message": "All unread notifications marked as read.",
                "marked_read_count": updated_count,
            },
            status=status.HTTP_200_OK,
        )


class NotificationPreferenceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        preferences = get_or_create_notification_preferences(request.user)
        return Response(
            NotificationPreferenceSerializer(preferences).data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request):
        preferences = get_or_create_notification_preferences(request.user)
        serializer = NotificationPreferenceSerializer(
            preferences,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)


class NotificationSummaryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        user_qs = Notification.objects.filter(recipient=request.user)

        counts = user_qs.aggregate(
            total_notifications=Count("id"),
            unread_notifications=Count("id", filter=Q(is_read=False)),
            read_notifications=Count("id", filter=Q(is_read=True)),
            notifications_today=Count(
                "id", filter=Q(created_at__date=today)
            ),
        )

        by_type_rows = (
            user_qs.values("notification_type")
            .annotate(count=Count("id"))
            .order_by("notification_type")
        )
        notifications_by_type = {
            row["notification_type"]: row["count"] for row in by_type_rows
        }

        return Response(
            {
                "total_notifications": counts["total_notifications"],
                "unread_notifications": counts["unread_notifications"],
                "read_notifications": counts["read_notifications"],
                "notifications_today": counts["notifications_today"],
                "notifications_by_type": notifications_by_type,
            },
            status=status.HTTP_200_OK,
        )
