
from django.db.models import ProtectedError

from rest_framework import generics, filters, status
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from rest_framework.views import APIView

from .models import Category, Author, Publisher, Book , BookCopy
from .services import delete_book_cover, upload_book_cover
from .serializers import (
    CategorySerializer,
    AuthorSerializer,
    PublisherSerializer,
    BookSerializer,
    BookCopySerializer,
    BookCopyStatusSerializer,
    BookCopyActivationSerializer,
)
from .pagination import StandardResultsPagination

from apps.accounts.permissions import IsSuperAdminOrLibrarian


class CategoryListCreateView(generics.ListCreateAPIView):
    queryset = Category.objects.all().order_by("name")
    serializer_class = CategorySerializer
    pagination_class = StandardResultsPagination

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            self.perform_destroy(instance)

        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This category cannot be deleted because "
                        "one or more books are associated with it."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)


class AuthorListCreateView(generics.ListCreateAPIView):
    queryset = Author.objects.all().order_by("name")
    serializer_class = AuthorSerializer
    pagination_class = StandardResultsPagination

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = ["name", "email", "biography"]
    ordering_fields = ["name", "created_at"]
    ordering = ["name"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]


class AuthorDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Author.objects.all()
    serializer_class = AuthorSerializer

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            self.perform_destroy(instance)

        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This author cannot be deleted because "
                        "one or more books are associated with this author."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)


class PublisherListCreateView(generics.ListCreateAPIView):
    queryset = Publisher.objects.all().order_by("name")
    serializer_class = PublisherSerializer
    pagination_class = StandardResultsPagination

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "name",
        "email",
        "phone",
        "address",
    ]

    ordering_fields = [
        "name",
        "created_at",
    ]

    ordering = ["name"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]


class PublisherDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = Publisher.objects.all()
    serializer_class = PublisherSerializer

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            self.perform_destroy(instance)

        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This publisher cannot be deleted because "
                        "one or more books are associated with it."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)


class BookListCreateView(generics.ListCreateAPIView):
    serializer_class = BookSerializer
    pagination_class = StandardResultsPagination

    filter_backends = [
        filters.SearchFilter,
        filters.OrderingFilter,
    ]

    search_fields = [
        "title",
        "subtitle",
        "isbn",
        "description",
        "authors__name",
        "category__name",
        "publisher__name",
    ]

    ordering_fields = [
        "title",
        "publication_year",
        "created_at",
        "updated_at",
    ]

    ordering = ["title"]

    def get_queryset(self):
        queryset = Book.objects.select_related(
            "category",
            "publisher",
        ).prefetch_related(
            "authors",
        )

        # Students should only see active books.
        if self.request.user.role == "STUDENT":
            queryset = queryset.filter(is_active=True)

        category_id = self.request.query_params.get("category")
        author_id = self.request.query_params.get("author")
        publisher_id = self.request.query_params.get("publisher")
        language = self.request.query_params.get("language")
        publication_year = self.request.query_params.get("publication_year")
        is_active = self.request.query_params.get("is_active")

        if category_id:
            if not category_id.isdigit():
                raise ValidationError({
                    "category": "Category ID must be a valid number."
                })
            queryset = queryset.filter(category_id=category_id)

        if author_id:
            if not author_id.isdigit():
                raise ValidationError({
                    "author": "Author ID must be a valid number."
                })
            queryset = queryset.filter(authors__id=author_id)

        if publisher_id:
            if not publisher_id.isdigit():
                raise ValidationError({
                    "publisher": "Publisher ID must be a valid number."
                })
            queryset = queryset.filter(publisher_id=publisher_id)

        if language:
            if language not in Book.Language.values:
                raise ValidationError({
                    "language": "Invalid language value."
                })
            queryset = queryset.filter(language=language)

        if publication_year:
            if not publication_year.isdigit():
                raise ValidationError({
                    "publication_year": "Publication year must be a valid number."
                })
            queryset = queryset.filter(
                publication_year=publication_year
            )

        if is_active is not None:
            if is_active.lower() not in ["true", "false"]:
                raise ValidationError({
                    "is_active": "Use true or false."
                })

            # Students cannot retrieve inactive books.
            if self.request.user.role != "STUDENT":
                queryset = queryset.filter(
                    is_active=is_active.lower() == "true"
                )

        return queryset.distinct()

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]


class BookDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = BookSerializer
    lookup_field = "pk"

    def get_queryset(self):
        queryset = Book.objects.select_related(
            "category",
            "publisher",
        ).prefetch_related(
            "authors",
        )

        if self.request.user.role == "STUDENT":
            queryset = queryset.filter(is_active=True)

        return queryset

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            self.perform_destroy(instance)

        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This book cannot be deleted because physical "
                        "copies or circulation records are associated with it. "
                        "Deactivate the book instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)


class BookCopyListCreateView(generics.ListCreateAPIView):
    pagination_class = StandardResultsPagination

    filter_backends = [filters.SearchFilter, filters.OrderingFilter]

    search_fields = [
        "accession_number",
        "barcode",
        "shelf_location",
        "book__title",
        "book__isbn",
    ]

    ordering_fields = [
        "accession_number",
        "purchase_date",
        "purchase_price",
        "created_at",
    ]

    ordering = ["accession_number"]

    def get_queryset(self):
        queryset = BookCopy.objects.select_related("book")

        if self.request.user.role == "STUDENT":
            queryset = queryset.filter(
                is_active=True,
                status=BookCopy.Status.AVAILABLE,
                book__is_active=True,
            )

        book_id = self.request.query_params.get("book")
        status_value = self.request.query_params.get("status")
        shelf_location = self.request.query_params.get("shelf_location")

        if book_id:
            queryset = queryset.filter(book_id=book_id)

        if status_value:
            if status_value not in BookCopy.Status.values:
                raise ValidationError({
                    "status": "Invalid copy status."
                })
            queryset = queryset.filter(status=status_value)

        if shelf_location:
            queryset = queryset.filter(
                shelf_location__icontains=shelf_location
            )

        return queryset

    def get_serializer_class(self):
        return BookCopySerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]


class BookCopyDetailView(generics.RetrieveUpdateDestroyAPIView):
    lookup_field = "pk"

    def get_queryset(self):
        queryset = BookCopy.objects.select_related("book")

        if self.request.user.role == "STUDENT":
            queryset = queryset.filter(
                is_active=True,
                status=BookCopy.Status.AVAILABLE,
                book__is_active=True,
            )

        return queryset

    def get_serializer_class(self):
        if self.request.method in ["PUT", "PATCH"]:
            return BookCopyUpdateSerializer

        return BookCopySerializer

    def get_permissions(self):
        if self.request.method in ["PUT", "PATCH", "DELETE"]:
            return [IsAuthenticated(), IsSuperAdminOrLibrarian()]

        return [IsAuthenticated()]

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()

        try:
            self.perform_destroy(instance)
        except ProtectedError:
            return Response(
                {
                    "message": (
                        "This physical copy has associated records "
                        "and cannot be deleted."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)

class BookCopyStatusUpdateView(generics.UpdateAPIView):
    queryset = BookCopy.objects.select_related("book")
    serializer_class = BookCopyStatusSerializer
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    http_method_names = ["patch", "options"]

class BookCopyActivationView(generics.UpdateAPIView):
    queryset = BookCopy.objects.select_related("book")
    serializer_class = BookCopyActivationSerializer
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    http_method_names = ["patch", "options"]


class BookCoverView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdminOrLibrarian]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, book_id):
        uploaded_file = request.FILES.get("cover")
        book = upload_book_cover(
            book_id=book_id,
            uploaded_file=uploaded_file,
        )
        return Response(
            {
                "message": "Book cover uploaded successfully.",
                "book": BookSerializer(book).data,
            },
            status=status.HTTP_200_OK,
        )

    def put(self, request, book_id):
        uploaded_file = request.FILES.get("cover")
        book = upload_book_cover(
            book_id=book_id,
            uploaded_file=uploaded_file,
        )
        return Response(
            {
                "message": "Book cover replaced successfully.",
                "book": BookSerializer(book).data,
            },
            status=status.HTTP_200_OK,
        )

    def delete(self, request, book_id):
        book, had_cover = delete_book_cover(book_id=book_id)
        message = (
            "Book cover deleted successfully."
            if had_cover
            else "Book has no cover image."
        )
        return Response(
            {
                "message": message,
                "book": BookSerializer(book).data,
            },
            status=status.HTTP_200_OK,
        )