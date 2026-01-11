import os
from django.db import models
from django.contrib.auth import get_user_model
from django.conf import settings
from documents.models import Document

User = get_user_model()


class ChatSession(models.Model):
    """Represents a chat session/window."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='chat_sessions')
    title = models.CharField(max_length=200, default='New Chat')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'chat_sessions'
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.user.username} - {self.title}"
    
    def delete(self, *args, **kwargs):
        """Override delete to clean up associated documents and files."""
        # Get all documents associated with this chat
        associated_documents = Document.objects.filter(
            chat_documents__chat_session=self
        ).distinct()
        
        # Delete documents that are ONLY associated with this chat
        for document in associated_documents:
            # Check if document is used in other chats (excluding this one)
            # Use the reverse relation from Document to ChatDocument
            other_chat_docs = document.chat_documents.exclude(chat_session=self)
            
            # If document is only in this chat, delete it (its delete method will handle file deletion)
            if other_chat_docs.count() == 0:
                document.delete()
        
        # Call parent delete (will cascade delete messages and chat_documents)
        super().delete(*args, **kwargs)


class ChatMessage(models.Model):
    """Represents a message in a chat session."""
    ROLE_CHOICES = [
        ('user', 'User'),
        ('assistant', 'Assistant'),
        ('system', 'System'),
    ]

    chat_session = models.ForeignKey(ChatSession, on_delete=models.CASCADE, related_name='messages')
    role = models.CharField(max_length=10, choices=ROLE_CHOICES)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)
    token_count = models.IntegerField(default=0)

    class Meta:
        db_table = 'chat_messages'
        ordering = ['created_at']

    def __str__(self):
        return f"{self.chat_session.title} - {self.role}"


class ChatDocument(models.Model):
    """Links documents to chat sessions (max 2 per chat)."""
    chat_session = models.ForeignKey(ChatSession, on_delete=models.CASCADE, related_name='chat_documents')
    document = models.ForeignKey(Document, on_delete=models.CASCADE)
    is_active = models.BooleanField(default=True)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'chat_documents'
        unique_together = ['chat_session', 'document']

