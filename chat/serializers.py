from rest_framework import serializers
from .models import ChatSession, ChatMessage, ChatDocument
from documents.serializers import DocumentSerializer


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ['id', 'role', 'content', 'created_at', 'token_count']
        read_only_fields = ['id', 'created_at', 'token_count']


class ChatDocumentSerializer(serializers.ModelSerializer):
    document = DocumentSerializer(read_only=True)
    document_id = serializers.IntegerField(write_only=True)

    class Meta:
        model = ChatDocument
        fields = ['id', 'document', 'document_id', 'is_active', 'added_at']
        read_only_fields = ['id', 'added_at']


class ChatSessionSerializer(serializers.ModelSerializer):
    messages = ChatMessageSerializer(many=True, read_only=True)
    chat_documents = ChatDocumentSerializer(many=True, read_only=True)
    message_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = ChatSession
        fields = ['id', 'title', 'created_at', 'updated_at', 'is_active', 
                  'messages', 'chat_documents', 'message_count']
        read_only_fields = ['id', 'created_at', 'updated_at']


class ChatSessionListSerializer(serializers.ModelSerializer):
    message_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = ChatSession
        fields = ['id', 'title', 'created_at', 'updated_at', 'is_active', 'message_count']

