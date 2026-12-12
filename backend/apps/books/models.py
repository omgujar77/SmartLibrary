
from django.db import models


class Category(models.Model):

    name = models.CharField(
        max_length=100,
        unique=True
    )

    description = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name_plural = "Categories"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Author(models.Model):

    name = models.CharField(
        max_length=150
    )

    biography = models.TextField(
        blank=True
    )

    email = models.EmailField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Publisher(models.Model):

    name = models.CharField(
        max_length=150,
        unique=True
    )

    address = models.TextField(
        blank=True
    )

    email = models.EmailField(
        blank=True
    )

    phone = models.CharField(
        max_length=15,
        blank=True
    )

    website = models.URLField(
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Book(models.Model):

    class Language(models.TextChoices):
        ENGLISH = "EN", "English"
        HINDI = "HI", "Hindi"
        MARATHI = "MR", "Marathi"
        OTHER = "OT", "Other"

    title = models.CharField(
        max_length=255
    )

    subtitle = models.CharField(
        max_length=255,
        blank=True
    )

    isbn = models.CharField(
        max_length=20,
        unique=True,
        null=True,
        blank=True
    )

    description = models.TextField(
        blank=True
    )

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="books"
    )

    authors = models.ManyToManyField(
        Author,
        related_name="books"
    )

    publisher = models.ForeignKey(
        Publisher,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="books"
    )

    publication_year = models.PositiveSmallIntegerField(
        null=True,
        blank=True
    )

    language = models.CharField(
        max_length=2,
        choices=Language.choices,
        default=Language.ENGLISH
    )

    edition = models.CharField(
        max_length=50,
        blank=True
    )

    pages = models.PositiveIntegerField(
        null=True,
        blank=True
    )

    cover_image = models.URLField(
        blank=True
    )

    cover_image_public_id = models.CharField(
        max_length=255,
        blank=True
    )

    is_active = models.BooleanField(
        default=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["title"]
        indexes = [
            models.Index(fields=["title"]),
            models.Index(fields=["isbn"]),
        ]

    def __str__(self):
        return self.title


class BookCopy(models.Model):

    class Status(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        ISSUED = "ISSUED", "Issued"
        DAMAGED = "DAMAGED", "Damaged"
        LOST = "LOST", "Lost"
        MAINTENANCE = "MAINTENANCE", "Under Maintenance"

    book = models.ForeignKey(
        Book,
        on_delete=models.PROTECT,
        related_name="copies"
    )

    accession_number = models.CharField(
        max_length=50,
        unique=True
    )

    barcode = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.AVAILABLE
    )

    shelf_location = models.CharField(
        max_length=100,
        blank=True
    )

    purchase_date = models.DateField(
        null=True,
        blank=True
    )

    purchase_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True
    )

    is_active = models.BooleanField(
        default=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["accession_number"]
        indexes = [
            models.Index(fields=["status"]),
            models.Index(fields=["book", "status"]),
        ]

    def __str__(self):
        return f"{self.book.title} - {self.accession_number}"
