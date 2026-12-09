from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from rag.services.ingestion_service import IngestionService

from .models import Document
from .serializers import DocumentSerializer


class DocumentUploadView(APIView):
    parser_classes = (MultiPartParser, FormParser)

    def post(self, request):
        serializer = DocumentSerializer(
            data=request.data
        )

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        document = serializer.save()

        try:
            document.status = Document.Status.PROCESSING
            document.save(
                update_fields=["status", "updated_at"]
            )

            ingestion_service = IngestionService()

            result = ingestion_service.ingest_document(
                file_path=document.file.path,
                document_id=document.id,
            )

            document.status = Document.Status.PROCESSED
            document.save(
                update_fields=["status", "updated_at"]
            )

            return Response(
                {
                    "document": DocumentSerializer(
                        document
                    ).data,
                    "ingestion": {
                        "chunk_count": result["chunk_count"],
                    },
                },
                status=status.HTTP_201_CREATED,
            )

        except Exception as exc:
            document.status = Document.Status.FAILED
            document.save(
                update_fields=["status", "updated_at"]
            )

            return Response(
                {
                    "error": "Document processing failed.",
                    "detail": str(exc),
                    "document": DocumentSerializer(
                        document
                    ).data,
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class DocumentListView(APIView):

    def get(self, request):
        documents = Document.objects.all().order_by(
            "-uploaded_at"
        )

        serializer = DocumentSerializer(
            documents,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )


class DocumentDetailView(APIView):

    def delete(self, request, document_id):
        try:
            document = Document.objects.get(
                id=document_id
            )

        except Document.DoesNotExist:
            return Response(
                {"error": "Document not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if document.status == Document.Status.PROCESSING:
            return Response(
                {"error": "Document is still processing."},
                status=status.HTTP_409_CONFLICT,
            )

        try:
            # Delete associated embeddings from ChromaDB
            ingestion_service = IngestionService()

            ingestion_service.delete_document(
                document_id=document.id
            )

            # Delete the physical PDF
            document.file.delete(save=False)

            # Delete the database record
            document.delete()

            return Response(
                status=status.HTTP_204_NO_CONTENT
            )

        except Exception as exc:
            return Response(
                {
                    "error": "Failed to delete document.",
                    "detail": str(exc),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )