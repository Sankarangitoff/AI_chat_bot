from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from .models import ChatSession, ChatMessage, ChatDocument
from .serializers import ChatSessionSerializer, ChatSessionListSerializer, ChatMessageSerializer
from documents.models import Document
from rag.services import RAGService
from memory.services import MemoryService
from django.db.models import Count

User = get_user_model()


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def chat_sessions(request):
    """List all chat sessions or create a new one."""
    if request.method == 'GET':
        sessions = ChatSession.objects.filter(user=request.user).annotate(
            message_count=Count('messages')
        )
        serializer = ChatSessionListSerializer(sessions, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        title = request.data.get('title', 'New Chat')
        
        session = ChatSession.objects.create(user=request.user, title=title)
        serializer = ChatSessionSerializer(session)
        return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def chat_session_detail(request, session_id):
    """Get, update, or delete a specific chat session."""
    try:
        session = ChatSession.objects.get(id=session_id)
    except ChatSession.DoesNotExist:
        return Response(
            {'error': 'Chat session not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check ownership
    if session.user != request.user:
        return Response(
            {'error': 'Permission denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'GET':
        serializer = ChatSessionSerializer(session)
        return Response(serializer.data)

    elif request.method == 'PUT':
        title = request.data.get('title')
        if title:
            session.title = title
            session.save()
        serializer = ChatSessionSerializer(session)
        return Response(serializer.data)

    elif request.method == 'DELETE':
        session.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def send_message(request, session_id):
    """Send a message and get AI response."""
    try:
        session = ChatSession.objects.get(id=session_id)
    except ChatSession.DoesNotExist:
        return Response(
            {'error': 'Chat session not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check ownership
    if session.user != request.user:
        return Response(
            {'error': 'Permission denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    user_message = request.data.get('message', '').strip()
    if not user_message:
        return Response(
            {'error': 'Message is required'},
            status=status.HTTP_400_BAD_REQUEST
        )

    # Save user message
    user_msg = ChatMessage.objects.create(
        chat_session=session,
        role='user',
        content=user_message
    )

    # Get selected document IDs from request (if provided)
    selected_document_ids = request.data.get('selected_document_ids')
    
    # Get active documents for this chat
    active_documents = ChatDocument.objects.filter(
        chat_session=session,
        is_active=True
    ).select_related('document')
    
    # If specific documents are selected, only use those
    documents_to_use = []
    if selected_document_ids and len(selected_document_ids) > 0:
        # Filter to only use selected documents that are active in this chat
        documents_to_use = [
            cd.document for cd in active_documents 
            if cd.document.id in selected_document_ids
        ]
    elif active_documents.exists():
        # If no selection, use all active documents (backward compatibility)
        documents_to_use = [cd.document for cd in active_documents]

    # Get memory for user
    memory_service = MemoryService()
    user_memory = memory_service.get_user_memory(session.user.id)

    # Get RAG context if documents are available
    rag_service = RAGService()
    rag_context = None
    context_relevance = 0.0
    if documents_to_use:
        rag_context, context_relevance = rag_service.retrieve_context(
            user_message,
            documents_to_use
        )

    # Generate AI response
    ai_response = rag_service.generate_response(
        user_message=user_message,
        chat_history=session.messages.all(),
        rag_context=rag_context,
        user_memory=user_memory,
        context_relevance=context_relevance
    )

    # Save AI response
    assistant_msg = ChatMessage.objects.create(
        chat_session=session,
        role='assistant',
        content=ai_response
    )

    # Update session timestamp
    session.save()

    return Response({
        'user_message': ChatMessageSerializer(user_msg).data,
        'assistant_message': ChatMessageSerializer(assistant_msg).data
    })


@api_view(['POST', 'DELETE'])
@permission_classes([IsAuthenticated])
def chat_document(request, session_id):
    """Add or remove a document from a chat session."""
    try:
        session = ChatSession.objects.get(id=session_id)
    except ChatSession.DoesNotExist:
        return Response(
            {'error': 'Chat session not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check ownership
    if session.user != request.user:
        return Response(
            {'error': 'Permission denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'POST':
        document_id = request.data.get('document_id')
        if not document_id:
            return Response(
                {'error': 'document_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Check max 2 documents per chat
        current_count = ChatDocument.objects.filter(chat_session=session).count()
        if current_count >= 2:
            return Response(
                {'error': 'Maximum 2 documents per chat session'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            document = Document.objects.get(id=document_id)
        except Document.DoesNotExist:
            return Response(
                {'error': 'Document not found'},
                status=status.HTTP_404_NOT_FOUND
            )

        chat_doc, created = ChatDocument.objects.get_or_create(
            chat_session=session,
            document=document
        )
        chat_doc.is_active = True
        chat_doc.save()

        return Response({
            'message': 'Document added to chat',
            'document_id': document_id
        }, status=status.HTTP_201_CREATED)

    elif request.method == 'DELETE':
        document_id = request.data.get('document_id')
        if document_id:
            ChatDocument.objects.filter(
                chat_session=session,
                document_id=document_id
            ).delete()
            return Response({'message': 'Document removed from chat'})
        else:
            return Response(
                {'error': 'document_id is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

