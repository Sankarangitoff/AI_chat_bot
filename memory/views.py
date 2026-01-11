from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from django.contrib.auth import get_user_model
from .models import UserMemory
from .serializers import UserMemorySerializer
from .services import MemoryService

User = get_user_model()


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def memory_list(request):
    """List all memories or create a new one."""
    if request.method == 'GET':
        memories = UserMemory.objects.filter(user=request.user, is_active=True)
        serializer = UserMemorySerializer(memories, many=True)
        return Response(serializer.data)

    elif request.method == 'POST':
        fact = request.data.get('fact', '').strip()
        if not fact:
            return Response(
                {'error': 'Fact is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        memory_service = MemoryService()
        memory = memory_service.add_memory(request.user.id, fact)

        if memory:
            serializer = UserMemorySerializer(memory)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        else:
            return Response(
                {'error': 'Failed to create memory'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )


@api_view(['PUT', 'DELETE'])
@permission_classes([IsAuthenticated])
def memory_detail(request, memory_id):
    """Update or delete a specific memory."""
    try:
        memory = UserMemory.objects.get(id=memory_id)
    except UserMemory.DoesNotExist:
        return Response(
            {'error': 'Memory not found'},
            status=status.HTTP_404_NOT_FOUND
        )
    
    # Check ownership
    if memory.user != request.user:
        return Response(
            {'error': 'Permission denied'},
            status=status.HTTP_403_FORBIDDEN
        )

    if request.method == 'PUT':
        fact = request.data.get('fact', '').strip()
        if not fact:
            return Response(
                {'error': 'Fact is required'},
                status=status.HTTP_400_BAD_REQUEST
            )

        memory_service = MemoryService()
        updated = memory_service.update_memory(memory_id, fact)
        if updated:
            serializer = UserMemorySerializer(updated)
            return Response(serializer.data)
        else:
            return Response(
                {'error': 'Failed to update memory'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    elif request.method == 'DELETE':
        memory_service = MemoryService()
        memory_service.delete_memory(memory_id)
        return Response(status=status.HTTP_204_NO_CONTENT)

