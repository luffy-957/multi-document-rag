from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from documents.models import Document

from rag.services.rag_service import RAGService

from .models import Conversation, Message
from .serializers import (
    ChatRequestSerializer,
    ConversationSerializer,
    ConversationListSerializer,
)


class ChatView(APIView):

    def post(self, request):
        # --------------------------------------------------
        # Validate request
        # --------------------------------------------------

        serializer = ChatRequestSerializer(
            data=request.data
        )

        if not serializer.is_valid():
            return Response(
                serializer.errors,
                status=status.HTTP_400_BAD_REQUEST,
            )

        question = serializer.validated_data[
            "question"
        ]

        conversation_id = serializer.validated_data.get(
            "conversation_id"
        )

        document_ids = serializer.validated_data.get(
            "document_ids"
        )

        k = serializer.validated_data.get(
            "k",
            4,
        )

        processed_ids = list(
            Document.objects.filter(
                status=Document.Status.PROCESSED
            ).values_list("id", flat=True)
        )

        if document_ids:
            invalid_ids = set(document_ids) - set(processed_ids)

            if invalid_ids:
                return Response(
                    {
                        "error": (
                            "Some selected documents do not exist "
                            "or have not been processed."
                        ),
                        "invalid_document_ids": sorted(invalid_ids),
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        else:
            document_ids = processed_ids

        if not document_ids:
            return Response(
                {
                    "error": (
                        "No processed documents available. "
                        "Please upload a PDF first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )        

        # --------------------------------------------------
        # Get or create conversation
        # --------------------------------------------------

        if conversation_id is not None:
            try:
                conversation = Conversation.objects.get(
                    id=conversation_id
                )

            except Conversation.DoesNotExist:
                return Response(
                    {
                        "error": (
                            "Conversation not found."
                        )
                    },
                    status=status.HTTP_404_NOT_FOUND,
                )

        else:
            conversation = Conversation.objects.create(
                title=question[:80],
            )

        # --------------------------------------------------
        # Save current user message
        # --------------------------------------------------

        user_message = Message.objects.create(
            conversation=conversation,
            role=Message.Role.USER,
            content=question,
        )

        # Build previous conversation history
        previous_messages = (
            conversation.messages
            .exclude(
                id=user_message.id
            )
            .order_by("created_at")
        )

        history = [
            {
                "role": message.role,
                "content": message.content,
            }
            for message in previous_messages
        ]

        # Run RAG

        try:
            rag_service = RAGService()

            result = rag_service.ask(
                question=question,
                k=k,
                document_ids=document_ids,
                history=history,
            )

        except Exception as exc:
            return Response(
                {
                    "error": (
                        "Failed to generate an answer."
                    ),
                    "detail": str(exc),
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # Save assistant message

        assistant_message = Message.objects.create(
            conversation=conversation,
            role=Message.Role.ASSISTANT,
            content=result["answer"],
            sources=result["sources"],
        )

        # --------------------------------------------------
        # Update conversation timestamp
        # --------------------------------------------------

        conversation.save(
            update_fields=["updated_at"]
        )

        # --------------------------------------------------
        # Return response
        # --------------------------------------------------

        return Response(
            {
                "conversation_id": conversation.id,
                "message_id": assistant_message.id,
                "answer": result["answer"],
                "sources": result["sources"],
            },
            status=status.HTTP_200_OK,
        )


class ConversationListView(APIView):

    def get(self, request):
        conversations = (
            Conversation.objects
            .all()
            .order_by("-updated_at")
        )

        serializer = ConversationListSerializer(
            conversations,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

class ConversationDetailView(APIView):

    def get(self, request, conversation_id):
        try:
            conversation = Conversation.objects.get(
                id=conversation_id
            )

        except Conversation.DoesNotExist:
            return Response(
                {"error": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        serializer = ConversationSerializer(conversation)

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    def patch(self, request, conversation_id):
        try:
            conversation = Conversation.objects.get(
                id=conversation_id
            )

        except Conversation.DoesNotExist:
            return Response(
                {"error": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        title = request.data.get("title", "")

        if not isinstance(title, str):
            return Response(
                {"error": "Title must be a string."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        title = title.strip()

        if not title:
            return Response(
                {"error": "Title cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        max_length = Conversation._meta.get_field(
            "title"
        ).max_length

        if max_length and len(title) > max_length:
            return Response(
                {
                    "error": (
                        f"Title cannot exceed "
                        f"{max_length} characters."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        conversation.title = title

        conversation.save(
            update_fields=["title", "updated_at"]
        )

        return Response(
            ConversationSerializer(conversation).data,
            status=status.HTTP_200_OK,
        )

    def delete(self, request, conversation_id):
        try:
            conversation = Conversation.objects.get(
                id=conversation_id
            )

        except Conversation.DoesNotExist:
            return Response(
                {"error": "Conversation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        conversation.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT,
        )