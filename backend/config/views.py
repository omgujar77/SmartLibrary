from django.http import JsonResponse


def health_check(request):
    return JsonResponse({
        "status": "success",
        "message": "Smart Library backend is running",
        "application": "Smart Library Management System"
    })