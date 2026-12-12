import logging

import cloudinary
import cloudinary.uploader
from PIL import Image, UnidentifiedImageError

from django.conf import settings
from django.db import transaction

from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, ValidationError

from .models import Book


logger = logging.getLogger(__name__)

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}
MIN_IMAGE_DIMENSION = 50
MAX_IMAGE_DIMENSION = 10000


class CloudinaryServiceError(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Image storage service is currently unavailable."
    default_code = "cloudinary_error"


def get_book_covers_folder():
    return getattr(
        settings, "CLOUDINARY_BOOK_COVERS_FOLDER", "smartlibrary/book-covers"
    ).strip("/")


def is_owned_cloudinary_public_id(public_id):
    if not public_id:
        return False
    folder = get_book_covers_folder()
    return public_id.startswith(f"{folder}/")


def _configure_cloudinary():
    cloud_name = getattr(settings, "CLOUDINARY_CLOUD_NAME", "")
    api_key = getattr(settings, "CLOUDINARY_API_KEY", "")
    api_secret = getattr(settings, "CLOUDINARY_API_SECRET", "")

    if not cloud_name or not api_key or not api_secret:
        raise CloudinaryServiceError(
            detail="Cloudinary credentials are not configured."
        )

    cloudinary.config(
        cloud_name=cloud_name,
        api_key=api_key,
        api_secret=api_secret,
        secure=True,
    )


def validate_cover_image(uploaded_file):
    if uploaded_file is None:
        raise ValidationError({"cover": "Cover image file is required."})

    file_size = getattr(uploaded_file, "size", 0)
    if not file_size or file_size <= 0:
        raise ValidationError({"cover": "Uploaded image file is empty."})

    max_size = getattr(settings, "BOOK_COVER_MAX_SIZE_BYTES", 5 * 1024 * 1024)
    if file_size > max_size:
        max_mb = max_size / (1024 * 1024)
        raise ValidationError({
            "cover": f"Image file size must not exceed {max_mb:.1f} MB."
        })

    try:
        uploaded_file.seek(0)
        with Image.open(uploaded_file) as img:
            img_format = img.format
            dimensions = img.size
            img.verify()
    except (UnidentifiedImageError, OSError, ValueError):
        raise ValidationError({"cover": "Invalid or corrupted image file."})
    finally:
        uploaded_file.seek(0)

    if img_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError({
            "cover": (
                "Unsupported image format. Allowed formats: "
                "JPEG, JPG, PNG, WebP."
            )
        })

    width, height = dimensions
    if (
        width < MIN_IMAGE_DIMENSION
        or height < MIN_IMAGE_DIMENSION
        or width > MAX_IMAGE_DIMENSION
        or height > MAX_IMAGE_DIMENSION
    ):
        raise ValidationError({
            "cover": (
                f"Image dimensions must be between {MIN_IMAGE_DIMENSION}x"
                f"{MIN_IMAGE_DIMENSION} and {MAX_IMAGE_DIMENSION}x"
                f"{MAX_IMAGE_DIMENSION} pixels."
            )
        })


def _safe_destroy_cloudinary_asset(public_id):
    if not is_owned_cloudinary_public_id(public_id):
        return

    try:
        _configure_cloudinary()
        result = cloudinary.uploader.destroy(public_id, resource_type="image")
        if isinstance(result, dict) and result.get("result") not in [
            "ok",
            "not found",
        ]:
            logger.warning(
                "Unexpected Cloudinary destroy result for %s: %s",
                public_id,
                result.get("result"),
            )
    except Exception:
        logger.exception(
            "Failed to delete Cloudinary asset with public_id=%s", public_id
        )


def upload_book_cover(*, book_id, uploaded_file):
    validate_cover_image(uploaded_file)

    try:
        book = Book.objects.get(pk=book_id)
    except Book.DoesNotExist:
        raise NotFound("Book not found.")

    if not book.is_active:
        raise ValidationError({
            "detail": "Cannot upload cover for an inactive book."
        })

    _configure_cloudinary()
    folder = get_book_covers_folder()

    try:
        uploaded_file.seek(0)
        upload_result = cloudinary.uploader.upload(
            uploaded_file,
            folder=folder,
            resource_type="image",
            overwrite=False,
        )
    except Exception:
        logger.exception(
            "Cloudinary upload failed for book_id=%s", book_id
        )
        raise CloudinaryServiceError(
            detail="Failed to upload cover image to Cloudinary."
        )

    secure_url = (
        upload_result.get("secure_url")
        if isinstance(upload_result, dict)
        else None
    )
    public_id = (
        upload_result.get("public_id")
        if isinstance(upload_result, dict)
        else None
    )

    if not secure_url or not public_id:
        raise CloudinaryServiceError(
            detail="Cloudinary returned an incomplete upload response."
        )

    try:
        with transaction.atomic():
            locked_book = Book.objects.select_for_update().get(pk=book_id)
            old_public_id = locked_book.cover_image_public_id
            locked_book.cover_image = secure_url
            locked_book.cover_image_public_id = public_id
            locked_book.save(
                update_fields=[
                    "cover_image",
                    "cover_image_public_id",
                    "updated_at",
                ]
            )
    except Exception:
        # Compensating cleanup so failed DB writes do not leave orphaned assets
        _safe_destroy_cloudinary_asset(public_id)
        raise

    if old_public_id and old_public_id != public_id:
        _safe_destroy_cloudinary_asset(old_public_id)

    return locked_book


def delete_book_cover(*, book_id):
    with transaction.atomic():
        try:
            locked_book = Book.objects.select_for_update().get(pk=book_id)
        except Book.DoesNotExist:
            raise NotFound("Book not found.")

        old_public_id = locked_book.cover_image_public_id
        had_cover = bool(locked_book.cover_image or old_public_id)

        if had_cover:
            locked_book.cover_image = ""
            locked_book.cover_image_public_id = ""
            locked_book.save(
                update_fields=[
                    "cover_image",
                    "cover_image_public_id",
                    "updated_at",
                ]
            )

    if old_public_id:
        _safe_destroy_cloudinary_asset(old_public_id)

    return locked_book, had_cover
