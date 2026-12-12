
from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryDetailView,
    AuthorListCreateView,
    AuthorDetailView,
    PublisherListCreateView,
    PublisherDetailView,
    BookListCreateView,
    BookDetailView,
    BookCopyListCreateView,
    BookCopyDetailView,
    BookCopyStatusUpdateView,
    BookCopyActivationView,
    BookCoverView,
)

urlpatterns = [
    path("categories/", CategoryListCreateView.as_view(), name="category-list-create"),
    path("categories/<int:pk>/", CategoryDetailView.as_view(), name="category-detail"),

    path("authors/", AuthorListCreateView.as_view(), name="author-list-create"),
    path("authors/<int:pk>/", AuthorDetailView.as_view(), name="author-detail"),

    path("publishers/", PublisherListCreateView.as_view(), name="publisher-list-create"),
    path("publishers/<int:pk>/", PublisherDetailView.as_view(), name="publisher-detail"),

    path("books/", BookListCreateView.as_view(), name="book-list-create"),
    path("books/<int:pk>/", BookDetailView.as_view(), name="book-detail"),
    path("<int:book_id>/cover/", BookCoverView.as_view(), name="book-cover"),

    path("copies/", BookCopyListCreateView.as_view(), name="book-copy-list-create"),
    path("copies/<int:pk>/", BookCopyDetailView.as_view(), name="book-copy-detail"),

    path(
    "copies/<int:pk>/status/",
    BookCopyStatusUpdateView.as_view(),
    name="book-copy-status-update",
    ),

    path(
    "copies/<int:pk>/activation/",
    BookCopyActivationView.as_view(),
    name="book-copy-activation",
    ),
]
