import os
from django.db import models
from django.contrib.auth import get_user_model
from django.conf import settings

User = get_user_model()


class Document(models.Model):
    """Stores uploaded documents."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='documents')
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to='documents/')
    file_type = models.CharField(max_length=50)  # pdf, docx, txt
    file_size = models.IntegerField()  # in bytes
    uploaded_at = models.DateTimeField(auto_now_add=True)
    processed = models.BooleanField(default=False)  # Whether RAG processing is complete

    class Meta:
        db_table = 'documents'
        ordering = ['-uploaded_at']

    def __str__(self):
        return self.title
    
    def delete(self, *args, **kwargs):
        """Override delete to remove file from filesystem."""
        # Delete file from filesystem
        if self.file:
            try:
                file_path = self.file.path
                if os.path.isfile(file_path):
                    os.remove(file_path)
            except Exception as e:
                # Log error but continue deletion
                print(f"Error deleting file {self.file.path}: {e}")
        
        # Call parent delete (will cascade delete chunks)
        super().delete(*args, **kwargs)


class DocumentChunk(models.Model):
    """Stores text chunks from documents for RAG."""
    document = models.ForeignKey(Document, on_delete=models.CASCADE, related_name='chunks')
    chunk_index = models.IntegerField()
    content = models.TextField()
    embedding = models.JSONField(null=True, blank=True)  # Vector embedding as JSON array
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'document_chunks'
        ordering = ['document', 'chunk_index']
        unique_together = ['document', 'chunk_index']

    def __str__(self):
        return f"{self.document.title} - Chunk {self.chunk_index}"

