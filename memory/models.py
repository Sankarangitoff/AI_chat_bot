from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class UserMemory(models.Model):
    """Stores user-provided facts that the bot should remember."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='memories')
    fact = models.TextField()  # e.g., "My name is John and I am a software engineer"
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = 'user_memories'
        ordering = ['-updated_at']

    def __str__(self):
        return f"{self.user.username}: {self.fact[:50]}..."

