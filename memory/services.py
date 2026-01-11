from django.contrib.auth import get_user_model
from .models import UserMemory

User = get_user_model()


class MemoryService:
    """Service for managing user memory/facts."""

    def add_memory(self, user_id, fact):
        """Add a new memory/fact for a user."""
        try:
            user = User.objects.get(id=user_id)
            memory = UserMemory.objects.create(user=user, fact=fact)
            return memory
        except User.DoesNotExist:
            return None

    def get_user_memory(self, user_id):
        """Get all active memories for a user."""
        try:
            user = User.objects.get(id=user_id)
            memories = UserMemory.objects.filter(user=user, is_active=True)
            return [m.fact for m in memories]
        except User.DoesNotExist:
            return []

    def get_memory_text(self, user_id):
        """Get formatted memory text for prompt inclusion."""
        memories = self.get_user_memory(user_id)
        if not memories:
            return ""
        
        memory_text = "User-provided facts to remember:\n"
        for i, memory in enumerate(memories, 1):
            memory_text += f"{i}. {memory}\n"
        return memory_text

    def update_memory(self, memory_id, fact):
        """Update an existing memory."""
        try:
            memory = UserMemory.objects.get(id=memory_id)
            memory.fact = fact
            memory.save()
            return memory
        except UserMemory.DoesNotExist:
            return None

    def delete_memory(self, memory_id):
        """Soft delete a memory."""
        try:
            memory = UserMemory.objects.get(id=memory_id)
            memory.is_active = False
            memory.save()
            return True
        except UserMemory.DoesNotExist:
            return False

