// API Base URL
const API_BASE = '/api';

// State Management
let currentChatId = null;
let chatSessions = [];
let documents = [];
let isDarkMode = true;

// DOM Elements
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const menuToggle = document.getElementById('menuToggle');
const newChatBtn = document.getElementById('newChatBtn');
const chatHistory = document.getElementById('chatHistory');
const messagesContainer = document.getElementById('messagesContainer');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const themeToggle = document.getElementById('themeToggle');
const chatTitle = document.getElementById('chatTitle');
const documentSelect = document.getElementById('documentSelect');
const docCount = document.getElementById('docCount');
const uploadBtn = document.getElementById('uploadBtn');
const uploadModal = document.getElementById('uploadModal');
const closeModal = document.getElementById('closeModal');
const fileInput = document.getElementById('fileInput');
const documentList = document.getElementById('documentList');
const charCount = document.getElementById('charCount');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
});

async function initializeApp() {
    loadTheme();
    setupEventListeners();
    await loadChatSessions();
    await loadDocuments();
    setupMessageInput();
}

// Event Listeners
function setupEventListeners() {
    sidebarToggle.addEventListener('click', toggleSidebar);
    menuToggle.addEventListener('click', toggleSidebar);
    newChatBtn.addEventListener('click', createNewChat);
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    themeToggle.addEventListener('click', toggleTheme);
    uploadBtn.addEventListener('click', () => uploadModal.classList.add('active'));
    closeModal.addEventListener('click', () => uploadModal.classList.remove('active'));
    fileInput.addEventListener('change', handleFileUpload);
    documentSelect.addEventListener('change', handleDocumentChange);
    
    // Close modal on outside click
    uploadModal.addEventListener('click', (e) => {
        if (e.target === uploadModal) {
            uploadModal.classList.remove('active');
        }
    });
}

function setupMessageInput() {
    messageInput.addEventListener('input', () => {
        // Auto-resize textarea
        messageInput.style.height = 'auto';
        messageInput.style.height = messageInput.scrollHeight + 'px';
        
        // Update character count
        charCount.textContent = messageInput.value.length;
    });
}

// Sidebar Functions
function toggleSidebar() {
    sidebar.classList.toggle('hidden');
}

// Theme Functions
function loadTheme() {
    const savedTheme = localStorage.getItem('theme');
    isDarkMode = savedTheme !== 'light';
    applyTheme();
}

function toggleTheme() {
    isDarkMode = !isDarkMode;
    applyTheme();
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
}

function applyTheme() {
    if (isDarkMode) {
        document.body.classList.add('dark-mode');
        document.body.classList.remove('light-mode');
        themeToggle.textContent = '🌙';
    } else {
        document.body.classList.add('light-mode');
        document.body.classList.remove('dark-mode');
        themeToggle.textContent = '☀️';
    }
}

// Chat Functions
async function loadChatSessions() {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/`);
        chatSessions = await response.json();
        renderChatHistory();
        
        // Load first chat if available
        if (chatSessions.length > 0 && !currentChatId) {
            selectChat(chatSessions[0].id);
        }
    } catch (error) {
        console.error('Error loading chat sessions:', error);
    }
}

function renderChatHistory() {
    chatHistory.innerHTML = '';
    chatSessions.forEach(session => {
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item ${session.id === currentChatId ? 'active' : ''}`;
        chatItem.innerHTML = `
            <span class="chat-item-title">${escapeHtml(session.title)}</span>
            <button class="chat-item-delete" onclick="deleteChat(${session.id}, event)">×</button>
        `;
        chatItem.addEventListener('click', () => selectChat(session.id));
        chatHistory.appendChild(chatItem);
    });
}

async function createNewChat() {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ title: 'New Chat' })
        });
        
        const newSession = await response.json();
        chatSessions.unshift(newSession);
        renderChatHistory();
        selectChat(newSession.id);
    } catch (error) {
        console.error('Error creating chat:', error);
        alert('Failed to create new chat');
    }
}

async function selectChat(sessionId) {
    currentChatId = sessionId;
    const session = chatSessions.find(s => s.id === sessionId);
    
    if (session) {
        chatTitle.textContent = session.title;
        await loadChatMessages(sessionId);
        await loadChatDocuments(sessionId);
    }
    
    renderChatHistory();
    clearWelcomeMessage();
}

async function loadChatMessages(sessionId) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`);
        const session = await response.json();
        
        messagesContainer.innerHTML = '';
        if (session.messages && session.messages.length > 0) {
            session.messages.forEach(msg => {
                addMessageToUI(msg.role, msg.content, false);
            });
        } else {
            showWelcomeMessage();
        }
    } catch (error) {
        console.error('Error loading messages:', error);
    }
}

async function deleteChat(sessionId, event) {
    event.stopPropagation();
    
    if (!confirm('Are you sure you want to delete this chat?')) {
        return;
    }
    
    try {
        await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            method: 'DELETE'
        });
        
        chatSessions = chatSessions.filter(s => s.id !== sessionId);
        renderChatHistory();
        
        if (currentChatId === sessionId) {
            currentChatId = null;
            messagesContainer.innerHTML = '';
            showWelcomeMessage();
            chatTitle.textContent = 'New Chat';
        }
    } catch (error) {
        console.error('Error deleting chat:', error);
        alert('Failed to delete chat');
    }
}

// Message Functions
async function sendMessage() {
    const message = messageInput.value.trim();
    if (!message || !currentChatId) {
        if (!currentChatId) {
            await createNewChat();
            // Retry after creating chat
            setTimeout(() => sendMessage(), 100);
            return;
        }
        return;
    }
    
    // Add user message to UI
    addMessageToUI('user', message, true);
    messageInput.value = '';
    messageInput.style.height = 'auto';
    charCount.textContent = '0';
    
    // Show typing indicator
    const typingId = showTypingIndicator();
    
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/message/`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ message })
        });
        
        const data = await response.json();
        hideTypingIndicator(typingId);
        
        if (data.assistant_message) {
            addMessageToUI('assistant', data.assistant_message.content, true);
        } else {
            addMessageToUI('assistant', 'Sorry, I encountered an error. Please try again.', true);
        }
    } catch (error) {
        hideTypingIndicator(typingId);
        console.error('Error sending message:', error);
        addMessageToUI('assistant', 'Sorry, I encountered an error. Please try again.', true);
    }
}

function addMessageToUI(role, content, scroll = true) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${role}`;
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = role === 'user' ? 'U' : 'AI';
    
    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    contentDiv.textContent = content;
    
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    messagesContainer.appendChild(messageDiv);
    
    if (scroll) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

function showTypingIndicator() {
    const typingDiv = document.createElement('div');
    typingDiv.className = 'message assistant';
    typingDiv.id = 'typing-indicator';
    
    const avatar = document.createElement('div');
    avatar.className = 'message-avatar';
    avatar.textContent = 'AI';
    
    const typingContent = document.createElement('div');
    typingContent.className = 'typing-indicator';
    typingContent.innerHTML = `
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
    `;
    
    typingDiv.appendChild(avatar);
    typingDiv.appendChild(typingContent);
    messagesContainer.appendChild(typingDiv);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    return 'typing-indicator';
}

function hideTypingIndicator(id) {
    const indicator = document.getElementById(id);
    if (indicator) {
        indicator.remove();
    }
}

function showWelcomeMessage() {
    messagesContainer.innerHTML = `
        <div class="welcome-message">
            <h2>Welcome to AI Chatbot</h2>
            <p>Start a conversation or upload documents to enable RAG-powered responses.</p>
        </div>
    `;
}

function clearWelcomeMessage() {
    const welcome = messagesContainer.querySelector('.welcome-message');
    if (welcome) {
        welcome.remove();
    }
}

// Document Functions
async function loadDocuments() {
    try {
        const response = await fetch(`${API_BASE}/documents/`);
        documents = await response.json();
        renderDocumentSelect();
        renderDocumentList();
    } catch (error) {
        console.error('Error loading documents:', error);
    }
}

function renderDocumentSelect() {
    documentSelect.innerHTML = '<option value="">No documents</option>';
    documents.forEach(doc => {
        const option = document.createElement('option');
        option.value = doc.id;
        option.textContent = doc.title;
        documentSelect.appendChild(option);
    });
}

async function loadChatDocuments(sessionId) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`);
        const session = await response.json();
        
        // Clear current selections
        Array.from(documentSelect.options).forEach(option => {
            option.selected = false;
        });
        
        // Select active documents
        if (session.chat_documents) {
            session.chat_documents.forEach(cd => {
                const option = Array.from(documentSelect.options).find(
                    opt => opt.value == cd.document.id
                );
                if (option) {
                    option.selected = true;
                }
            });
            updateDocCount();
        }
    } catch (error) {
        console.error('Error loading chat documents:', error);
    }
}

async function handleDocumentChange() {
    if (!currentChatId) return;
    
    const selectedIds = Array.from(documentSelect.selectedOptions)
        .map(opt => parseInt(opt.value))
        .filter(id => id);
    
    // Remove all documents first
    const currentDocs = Array.from(documentSelect.options)
        .filter(opt => opt.value && opt.selected)
        .map(opt => parseInt(opt.value));
    
    // Add selected documents
    for (const docId of selectedIds) {
        if (!currentDocs.includes(docId)) {
            try {
                await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ document_id: docId })
                });
            } catch (error) {
                console.error('Error adding document:', error);
            }
        }
    }
    
    // Remove unselected documents
    const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`);
    const session = await response.json();
    if (session.chat_documents) {
        for (const cd of session.chat_documents) {
            if (!selectedIds.includes(cd.document.id)) {
                try {
                    await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                        method: 'DELETE',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({ document_id: cd.document.id })
                    });
                } catch (error) {
                    console.error('Error removing document:', error);
                }
            }
        }
    }
    
    updateDocCount();
}

function updateDocCount() {
    const selectedCount = Array.from(documentSelect.selectedOptions)
        .filter(opt => opt.value).length;
    docCount.textContent = `${selectedCount}/2`;
    
    // Disable options if max reached
    if (selectedCount >= 2) {
        Array.from(documentSelect.options).forEach(option => {
            if (!option.selected && option.value) {
                option.disabled = true;
            }
        });
    } else {
        Array.from(documentSelect.options).forEach(option => {
            option.disabled = false;
        });
    }
}

async function handleFileUpload() {
    const file = fileInput.files[0];
    if (!file) return;
    
    const title = document.getElementById('documentTitle').value || file.name;
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    
    try {
        const response = await fetch(`${API_BASE}/documents/`, {
            method: 'POST',
            body: formData
        });
        
        if (response.ok) {
            const newDoc = await response.json();
            documents.push(newDoc);
            renderDocumentSelect();
            renderDocumentList();
            fileInput.value = '';
            document.getElementById('documentTitle').value = '';
            alert('Document uploaded and processed successfully!');
        } else {
            const error = await response.json();
            alert(`Error: ${error.error || 'Failed to upload document'}`);
        }
    } catch (error) {
        console.error('Error uploading document:', error);
        alert('Failed to upload document');
    }
}

function renderDocumentList() {
    documentList.innerHTML = '';
    documents.forEach(doc => {
        const docItem = document.createElement('div');
        docItem.className = 'document-item';
        docItem.innerHTML = `
            <span class="document-item-name">${escapeHtml(doc.title)}</span>
            <button class="document-item-delete" onclick="deleteDocument(${doc.id})">Delete</button>
        `;
        documentList.appendChild(docItem);
    });
}

async function deleteDocument(docId) {
    if (!confirm('Are you sure you want to delete this document?')) {
        return;
    }
    
    try {
        await fetch(`${API_BASE}/documents/${docId}/`, {
            method: 'DELETE'
        });
        
        documents = documents.filter(d => d.id !== docId);
        renderDocumentSelect();
        renderDocumentList();
    } catch (error) {
        console.error('Error deleting document:', error);
        alert('Failed to delete document');
    }
}

// Utility Functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

