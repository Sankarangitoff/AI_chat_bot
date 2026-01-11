from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

User = get_user_model()


class Command(BaseCommand):
    help = 'Promote an existing user to admin (set is_staff=True)'

    def add_arguments(self, parser):
        parser.add_argument('username', type=str, help='Username of the user to promote to admin')

    def handle(self, *args, **options):
        username = options['username']
        
        try:
            user = User.objects.get(username=username)
            if user.is_staff:
                self.stdout.write(self.style.WARNING(f'User "{username}" is already an admin.'))
            else:
                user.is_staff = True
                user.save()
                self.stdout.write(self.style.SUCCESS(f'Successfully promoted "{username}" to admin.'))
        except User.DoesNotExist:
            self.stdout.write(self.style.ERROR(f'User "{username}" does not exist.'))
            self.stdout.write(self.style.WARNING('Available users:'))
            for u in User.objects.all():
                self.stdout.write(f'  - {u.username} (is_staff: {u.is_staff})')

