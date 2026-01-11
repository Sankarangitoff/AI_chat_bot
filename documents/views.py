import os
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from django.db.models import Count
from .models import Document
from .serializers import DocumentSerializer
from rag.services import RAGService

User = get_user_model()


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def document_list(request):
    """List all documents or upload a new one."""
    if request.method == 'GET':
        # Filter by chat_session if provided
        chat_session_id = request.query_params.get('chat_session_id')
        
        if chat_session_id:
            # Only return documents associated with this chat session
            from chat.models import ChatDocument, ChatSession
            # Verify chat session belongs to user
            try:
                chat_session = ChatSession.objects.get(id=chat_session_id, user=request.user)
            except ChatSession.DoesNotExist:
                return Response(
                    {'error': 'Chat session not found or access denied'},
                    status=status.HTTP_404_NOT_FOUND
                )
            document_ids = ChatDocument.objects.filter(
                chat_session_id=chat_session_id
            ).values_list('document_id', flat=True)
            documents = Document.objects.filter(
                id__in=document_ids,
                user=request.user
            ).annotate(chunks_count=Count('chunks'))
        else:
            documents = Document.objects.filter(user=request.user).annotate(
                chunks_count=Count('chunks')
            )
        serializer = DocumentSerializer(documents, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        if 'file' not in request.FILES:
            return Response(
                {'error': 'No file provided'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Require chat_session_id for upload
        chat_session_id = request.data.get('chat_session_id')
        if not chat_session_id:
            return Response(
                {'error': 'chat_session_id is required. Documents must be associated with a chat.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate chat session exists and belongs to user
        from chat.models import ChatSession
        try:
            chat_session = ChatSession.objects.get(id=chat_session_id, user=request.user)
        except ChatSession.DoesNotExist:
            return Response(
                {'error': 'Chat session not found or access denied'},
                status=status.HTTP_404_NOT_FOUND
            )

        file = request.FILES['file']
        title = request.data.get('title', file.name)

        # Determine file type
        file_ext = os.path.splitext(file.name)[1].lower()
        file_type_map = {
            '.pdf': 'pdf',
            '.docx': 'docx',
            '.txt': 'txt',
            '.doc': 'docx'
        }
        file_type = file_type_map.get(file_ext, 'unknown')

        if file_type == 'unknown':
            return Response(
                {'error': 'Unsupported file type. Supported: PDF, DOCX, TXT'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Create document
        document = Document.objects.create(
            user=request.user,
            title=title,
            file=file,
            file_type=file_type,
            file_size=file.size
        )

        # Process document for RAG (async in production, sync for demo)
        rag_service = RAGService()
        try:
            rag_service.process_document(document)
            document.processed = True
            document.save()
        except Exception as e:
            return Response(
                {'error': f'Error processing document: {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        # Automatically associate document with the chat session
        from chat.models import ChatDocument
        # Check if chat already has 2 documents
        current_count = ChatDocument.objects.filter(chat_session=chat_session).count()
        if current_count >= 2:
            return Response(
                {'error': 'Maximum 2 documents per chat session. Please remove a document first.'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        ChatDocument.objects.create(
            chat_session=chat_session,
            document=document,
            is_active=True
        )

        serializer = DocumentSerializer(document)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'DELETE'])
@permission_classes([IsAuthenticated])
def document_detail(request, document_id):
    """Get or delete a specific document."""
    try:
        document = Document.objects.get(id=document_id)
    except Document.DoesNotExist:
        return Response(
            {'error': 'Document not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check ownership
    if document.user != request.user:
        return Response(
            {'error': 'Permission denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'GET':
        serializer = DocumentSerializer(document)
        return Response(serializer.data)

    elif request.method == 'DELETE':
        # Delete document (model's delete method will handle file deletion)
        document.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

