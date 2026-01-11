from rest_framework import serializers
from .models import Document, DocumentChunk


class DocumentChunkSerializer(serializers.ModelSerializer):
    class Meta:
        model = DocumentChunk
        fields = ['id', 'chunk_index', 'content', 'created_at']
        read_only_fields = ['id', 'created_at']


class DocumentSerializer(serializers.ModelSerializer):
    chunks_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Document
        fields = ['id', 'title', 'file', 'file_type', 'file_size', 
                  'uploaded_at', 'processed', 'chunks_count']
        read_only_fields = ['id', 'uploaded_at', 'processed', 'chunks_count']

