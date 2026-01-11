from django.urls import path
from . import views

urlpatterns = [
    path('sessions/', views.chat_sessions, name='chat_sessions'),
    path('sessions/<int:session_id>/', views.chat_session_detail, name='chat_session_detail'),
    path('sessions/<int:session_id>/message/', views.send_message, name='send_message'),
    path('sessions/<int:session_id>/document/', views.chat_document, name='chat_document'),
]

