from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from documents.models import Document
from .services import RAGService


@api_view(['POST'])
@permission_classes([AllowAny])
def retrieve_context(request):
    """Retrieve relevant context from documents for a query."""
    query = request.data.get('query', '').strip()
    document_ids = request.data.get('document_ids', [])

    if not query:
        return Response(
            {'error': 'Query is required'},
            status=status.HTTP_400_BAD_REQUEST
        )

    if not document_ids:
        return Response(
            {'error': 'document_ids is required'},
            status=status.HTTP_400_BAD_REQUEST
        )

    documents = Document.objects.filter(id__in=document_ids)
    if not documents.exists():
        return Response(
            {'error': 'No documents found'},
            status=status.HTTP_404_NOT_FOUND
        )

    rag_service = RAGService()
    context, relevance = rag_service.retrieve_context(query, list(documents))

    return Response({
        'query': query,
        'context': context,
        'relevance_score': relevance,
        'document_count': documents.count()
    })

