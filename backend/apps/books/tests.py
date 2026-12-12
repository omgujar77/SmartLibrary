import io
from unittest.mock import patch

from PIL import Image

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Author, Book, Category, Publisher


User = get_user_model()


def _make_test_image(fmt="JPEG", size=(120, 160), filename="cover.jpg"):
    buf = io.BytesIO()
    img = Image.new("RGB", size, color=(30, 60, 120))
    img.save(buf, format=fmt)
    buf.seek(0)
    content_type = {
        "JPEG": "image/jpeg",
        "PNG": "image/png",
        "WEBP": "image/webp",
        "GIF": "image/gif",
    }.get(fmt, "application/octet-stream")
    return SimpleUploadedFile(filename, buf.getvalue(), content_type=content_type)


@override_settings(
    CLOUDINARY_CLOUD_NAME="demo_cloud",
    CLOUDINARY_API_KEY="demo_key",
    CLOUDINARY_API_SECRET="demo_secret",
    CLOUDINARY_BOOK_COVERS_FOLDER="smartlibrary/book-covers",
)
class BookCoverManagementTests(APITestCase):
    def setUp(self):
        self.super_admin = User.objects.create_user(
            username="superadmin",
            email="superadmin@example.com",
            password="Password123!",
            role=User.Role.SUPER_ADMIN,
        )
        self.librarian = User.objects.create_user(
            username="librarian1",
            email="librarian1@example.com",
            password="Password123!",
            role=User.Role.LIBRARIAN,
        )
        self.student = User.objects.create_user(
            username="student1",
            email="student1@example.com",
            password="Password123!",
            role=User.Role.STUDENT,
        )

        self.category = Category.objects.create(name="Fiction")
        self.author = Author.objects.create(name="Jane Doe")
        self.publisher = Publisher.objects.create(name="Acme Books")
        self.book = Book.objects.create(
            title="Cloud Engineering",
            isbn="9781234567890",
            category=self.category,
            publisher=self.publisher,
            is_active=True,
        )
        self.book.authors.add(self.author)
        self.cover_url = reverse("book-cover", kwargs={"book_id": self.book.id})

    def authenticate_as(self, user):
        token = str(RefreshToken.for_user(user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")

    def clear_auth(self):
        self.client.credentials()

    @patch("apps.books.services.cloudinary.uploader.upload")
    def test_successful_cover_upload_librarian_and_super_admin(
        self, mock_upload
    ):
        mock_upload.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/c1.jpg",
            "public_id": "smartlibrary/book-covers/c1",
        }

        self.authenticate_as(self.librarian)
        res = self.client.post(
            self.cover_url,
            {"cover": _make_test_image("PNG", filename="cover.png")},
            format="multipart",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            res.data["book"]["cover_image"],
            "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/c1.jpg",
        )
        self.book.refresh_from_db()
        self.assertEqual(
            self.book.cover_image_public_id, "smartlibrary/book-covers/c1"
        )

        # Super Admin can also upload/replace
        mock_upload.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v2/smartlibrary/book-covers/c2.webp",
            "public_id": "smartlibrary/book-covers/c2",
        }
        self.authenticate_as(self.super_admin)
        with patch(
            "apps.books.services.cloudinary.uploader.destroy"
        ) as mock_destroy:
            mock_destroy.return_value = {"result": "ok"}
            res2 = self.client.post(
                self.cover_url,
                {"cover": _make_test_image("WEBP", filename="cover.webp")},
                format="multipart",
            )
            self.assertEqual(res2.status_code, status.HTTP_200_OK)
            mock_destroy.assert_called_once_with(
                "smartlibrary/book-covers/c1", resource_type="image"
            )

    @patch("apps.books.services.cloudinary.uploader.destroy")
    @patch("apps.books.services.cloudinary.uploader.upload")
    def test_successful_cover_replacement_and_deletion(
        self, mock_upload, mock_destroy
    ):
        self.book.cover_image = (
            "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/old.jpg"
        )
        self.book.cover_image_public_id = "smartlibrary/book-covers/old"
        self.book.save(update_fields=["cover_image", "cover_image_public_id"])

        mock_upload.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v2/smartlibrary/book-covers/new.jpg",
            "public_id": "smartlibrary/book-covers/new",
        }
        mock_destroy.return_value = {"result": "ok"}

        self.authenticate_as(self.librarian)
        put_res = self.client.put(
            self.cover_url,
            {"cover": _make_test_image("JPEG")},
            format="multipart",
        )
        self.assertEqual(put_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            put_res.data["book"]["cover_image"],
            "https://res.cloudinary.com/demo/image/upload/v2/smartlibrary/book-covers/new.jpg",
        )
        mock_destroy.assert_called_once_with(
            "smartlibrary/book-covers/old", resource_type="image"
        )

        # Delete cover
        mock_destroy.reset_mock()
        del_res = self.client.delete(self.cover_url)
        self.assertEqual(del_res.status_code, status.HTTP_200_OK)
        self.assertEqual(del_res.data["book"]["cover_image"], "")
        self.book.refresh_from_db()
        self.assertEqual(self.book.cover_image, "")
        self.assertEqual(self.book.cover_image_public_id, "")
        mock_destroy.assert_called_once_with(
            "smartlibrary/book-covers/new", resource_type="image"
        )

        # Delete when no cover exists is graceful
        mock_destroy.reset_mock()
        del_again = self.client.delete(self.cover_url)
        self.assertEqual(del_again.status_code, status.HTTP_200_OK)
        mock_destroy.assert_not_called()

    def test_validation_errors_missing_format_size_corrupted_missing_book(self):
        self.authenticate_as(self.librarian)

        # Missing cover
        self.assertEqual(
            self.client.post(self.cover_url, {}, format="multipart").status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Unsupported format (GIF)
        self.assertEqual(
            self.client.post(
                self.cover_url,
                {"cover": _make_test_image("GIF", filename="cover.gif")},
                format="multipart",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Corrupted / disguised executable bytes
        fake_img = SimpleUploadedFile(
            "malware.jpg", b"MZ\x90\x00not_an_image", content_type="image/jpeg"
        )
        self.assertEqual(
            self.client.post(
                self.cover_url, {"cover": fake_img}, format="multipart"
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Oversized image
        with override_settings(BOOK_COVER_MAX_SIZE_BYTES=50):
            self.assertEqual(
                self.client.post(
                    self.cover_url,
                    {"cover": _make_test_image("JPEG")},
                    format="multipart",
                ).status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        # Missing book
        missing_url = reverse("book-cover", kwargs={"book_id": 999999})
        self.assertEqual(
            self.client.post(
                missing_url,
                {"cover": _make_test_image("JPEG")},
                format="multipart",
            ).status_code,
            status.HTTP_404_NOT_FOUND,
        )

    def test_permissions_student_and_unauthenticated_rejected(self):
        self.clear_auth()
        self.assertEqual(
            self.client.post(
                self.cover_url,
                {"cover": _make_test_image("JPEG")},
                format="multipart",
            ).status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.authenticate_as(self.student)
        self.assertEqual(
            self.client.post(
                self.cover_url,
                {"cover": _make_test_image("JPEG")},
                format="multipart",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.put(
                self.cover_url,
                {"cover": _make_test_image("JPEG")},
                format="multipart",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.delete(self.cover_url).status_code,
            status.HTTP_403_FORBIDDEN,
        )

    @patch("apps.books.services.cloudinary.uploader.destroy")
    @patch("apps.books.services.cloudinary.uploader.upload")
    def test_external_url_and_cloudinary_failures_handled_safely(
        self, mock_upload, mock_destroy
    ):
        # Existing external URL (no public_id) must NOT trigger destroy
        self.book.cover_image = "https://example.com/external-cover.jpg"
        self.book.cover_image_public_id = ""
        self.book.save(update_fields=["cover_image", "cover_image_public_id"])

        self.authenticate_as(self.librarian)
        del_ext = self.client.delete(self.cover_url)
        self.assertEqual(del_ext.status_code, status.HTTP_200_OK)
        mock_destroy.assert_not_called()

        # Upload failure preserves existing cover
        self.book.cover_image = "https://example.com/keep-me.jpg"
        self.book.save(update_fields=["cover_image"])
        mock_upload.side_effect = RuntimeError("Cloudinary timeout")
        fail_res = self.client.put(
            self.cover_url,
            {"cover": _make_test_image("JPEG")},
            format="multipart",
        )
        self.assertEqual(
            fail_res.status_code, status.HTTP_503_SERVICE_UNAVAILABLE
        )
        self.book.refresh_from_db()
        self.assertEqual(
            self.book.cover_image, "https://example.com/keep-me.jpg"
        )

        # Deletion failure during replace does not lose newly uploaded cover
        mock_upload.side_effect = None
        mock_upload.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v3/smartlibrary/book-covers/new3.jpg",
            "public_id": "smartlibrary/book-covers/new3",
        }
        self.book.cover_image_public_id = "smartlibrary/book-covers/old3"
        self.book.save(update_fields=["cover_image_public_id"])
        mock_destroy.side_effect = RuntimeError("Delete failed")

        ok_res = self.client.put(
            self.cover_url,
            {"cover": _make_test_image("JPEG")},
            format="multipart",
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        self.book.refresh_from_db()
        self.assertEqual(
            self.book.cover_image_public_id, "smartlibrary/book-covers/new3"
        )

    @patch("apps.books.services.cloudinary.uploader.upload")
    def test_existing_book_apis_and_updates_preserve_cover(self, mock_upload):
        mock_upload.return_value = {
            "secure_url": "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/c9.jpg",
            "public_id": "smartlibrary/book-covers/c9",
        }
        self.authenticate_as(self.librarian)
        self.client.post(
            self.cover_url,
            {"cover": _make_test_image("JPEG")},
            format="multipart",
        )

        # Normal PATCH update without cover_image preserves cover_image & public_id
        patch_res = self.client.patch(
            reverse("book-detail", kwargs={"pk": self.book.id}),
            {"title": "Cloud Engineering 2nd Ed"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            patch_res.data["cover_image"],
            "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/c9.jpg",
        )
        self.book.refresh_from_db()
        self.assertEqual(
            self.book.cover_image_public_id, "smartlibrary/book-covers/c9"
        )

        # List API returns cover_image
        list_res = self.client.get(reverse("book-list-create"))
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(
            list_res.data["results"][0]["cover_image"],
            "https://res.cloudinary.com/demo/image/upload/v1/smartlibrary/book-covers/c9.jpg",
        )
