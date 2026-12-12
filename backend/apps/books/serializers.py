
from rest_framework import serializers

from .models import Category, Author, Publisher, Book , BookCopy


class CategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]


class AuthorSerializer(serializers.ModelSerializer):

    class Meta:
        model = Author
        fields = [
            "id",
            "name",
            "biography",
            "email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]


class PublisherSerializer(serializers.ModelSerializer):

    class Meta:
        model = Publisher
        fields = [
            "id",
            "name",
            "address",
            "email",
            "phone",
            "website",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]


class BookSerializer(serializers.ModelSerializer):
    category_id = serializers.PrimaryKeyRelatedField(
        queryset=Category.objects.all(),
        source="category",
        write_only=True,
    )

    category_details = CategorySerializer(
        source="category",
        read_only=True,
    )

    author_ids = serializers.PrimaryKeyRelatedField(
        queryset=Author.objects.all(),
        source="authors",
        many=True,
        write_only=True,
    )

    authors_details = AuthorSerializer(
        source="authors",
        many=True,
        read_only=True,
    )

    publisher_id = serializers.PrimaryKeyRelatedField(
        queryset=Publisher.objects.all(),
        source="publisher",
        required=False,
        allow_null=True,
        write_only=True,
    )

    publisher_details = PublisherSerializer(
        source="publisher",
        read_only=True,
    )

    isbn = serializers.CharField(
        required=False,
        allow_blank=True,
        allow_null=True,
    )

    class Meta:
        model = Book
        fields = [
            "id",
            "title",
            "subtitle",
            "isbn",
            "description",
            "category_id",
            "category_details",
            "author_ids",
            "authors_details",
            "publisher_id",
            "publisher_details",
            "publication_year",
            "language",
            "edition",
            "pages",
            "cover_image",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate_isbn(self, value):
        if value == "":
            return None

        return value


class BookCopySerializer(serializers.ModelSerializer):
    book_id = serializers.PrimaryKeyRelatedField(
        queryset=Book.objects.filter(is_active=True),
        source="book",
        write_only=True,
    )

    book_details = BookSerializer(source="book", read_only=True)

    class Meta:
        model = BookCopy
        fields = [
            "id",
            "book_id",
            "book_details",
            "accession_number",
            "barcode",
            "status",
            "shelf_location",
            "purchase_date",
            "purchase_price",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "is_active",
            "created_at",
            "updated_at",
        ]


class BookCopyUpdateSerializer(serializers.ModelSerializer):
    book_details = BookSerializer(source="book", read_only=True)

    class Meta:
        model = BookCopy
        fields = [
            "id",
            "book_details",
            "accession_number",
            "barcode",
            "status",
            "shelf_location",
            "purchase_date",
            "purchase_price",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "is_active",
            "created_at",
            "updated_at",
        ]


class BookCopyStatusSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookCopy
        fields = ["id", "status"]
        read_only_fields = ["id"]

    def validate_status(self, value):
        if value == BookCopy.Status.ISSUED:
            raise serializers.ValidationError(
                "Copy status cannot be changed to ISSUED manually."
            )

        if self.instance.status == BookCopy.Status.ISSUED:
            raise serializers.ValidationError(
                "An issued copy cannot be manually updated."
            )

        return value


class BookCopyActivationSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookCopy
        fields = ["id", "is_active"]
        read_only_fields = ["id"]

    def validate_is_active(self, value):
        if self.instance.status == BookCopy.Status.ISSUED:
            raise serializers.ValidationError(
                "An issued copy cannot be activated or deactivated."
            )

        if value and self.instance.status != BookCopy.Status.AVAILABLE:
            raise serializers.ValidationError(
                "Only an AVAILABLE copy can be activated."
            )

        return value
