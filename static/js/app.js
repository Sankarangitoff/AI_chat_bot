// API Base URL
const API_BASE = '/api';

// Authentication State
let authToken = localStorage.getItem('authToken');
let currentUser = null;

// State Management
let currentChatId = null;
let chatSessions = [];
let documents = [];
let isDarkMode = true;
let currentChatDocumentCount = 0; // Cache document count for current chat
let selectedDocumentIds = new Set(); // Track selected documents for RAG context

// Auth Helper Functions
function getAuthHeaders(includeContentType = true) {
    const headers = {};
    if (includeContentType) {
        headers['Content-Type'] = 'application/json';
    }
    if (authToken) {
        headers['Authorization'] = `Token ${authToken}`;
    }
    return headers;
}

// Helper for FormData requests (don't set Content-Type, browser will set it with boundary)
function getAuthHeadersForFormData() {
    const headers = {};
    if (authToken) {
        headers['Authorization'] = `Token ${authToken}`;
    }
    return headers;
}

async function checkAuth() {
    if (!authToken) {
        showAuthModal();
        return false;
    }
    try {
        const response = await fetch(`${API_BASE}/auth/current-user/`, {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            currentUser = await response.json();
            return true;
        } else {
            localStorage.removeItem('authToken');
            authToken = null;
            showAuthModal();
            return false;
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        showAuthModal();
        return false;
    }
}

function showAuthModal() {
    document.getElementById('authModal').style.display = 'flex';
    document.getElementById('appContainer').style.display = 'none';
    document.getElementById('adminPanel').style.display = 'none';
    clearAuthForms();
}

function clearAuthForms() {
    // Clear all form fields
    document.getElementById('loginUsername').value = '';
    document.getElementById('loginPassword').value = '';
    document.getElementById('signupUsername').value = '';
    document.getElementById('signupEmail').value = '';
    document.getElementById('signupPassword').value = '';
    
    // Clear error messages
    document.getElementById('loginError').textContent = '';
    document.getElementById('signupError').textContent = '';
    
    // Switch to login tab
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
    document.querySelector('.auth-tab[data-tab="login"]').classList.add('active');
    document.getElementById('loginForm').classList.add('active');
}

function hideAuthModal() {
    document.getElementById('authModal').style.display = 'none';
    document.getElementById('appContainer').style.display = 'flex';
}

function setAuthToken(token, user) {
    authToken = token;
    localStorage.setItem('authToken', token);
    currentUser = user;
    hideAuthModal();
    updateUserInfo();
    initializeApp();
}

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
const chatSelectUpload = null; // Removed - documents auto-associate with current chat
// Removed sidebar documents section - now documents are under each chat
const activeDocumentsList = null; // Not used anymore

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    console.log('DOM Content Loaded, initializing app...');
    loadTheme();
    setupAuthEventListeners();
    const isAuthenticated = await checkAuth();
    if (isAuthenticated) {
        initializeApp();
    }
});

async function initializeApp() {
    console.log('initializeApp called');
    setupEventListeners();
    console.log('Loading chat sessions...');
    await loadChatSessions();
    console.log('Chat sessions loaded, count:', chatSessions.length);
    await loadDocuments();
    setupMessageInput();
    // Initialize UI state
    updateMenuToggleArrow();
    console.log('App initialized');
}

function updateUserInfo() {
    const userInfo = document.getElementById('userInfo');
    const adminBtn = document.getElementById('adminBtn');
    if (currentUser) {
        userInfo.textContent = `Welcome, ${currentUser.username}`;
        if (currentUser.is_staff) {
            adminBtn.style.display = 'inline-block';
        }
    }
}

function setupAuthEventListeners() {
    // Tab switching
    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const tabName = tab.dataset.tab;
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`${tabName}Form`).classList.add('active');
        });
    });

    // Login form
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('loginUsername').value;
        const password = document.getElementById('loginPassword').value;
        const errorDiv = document.getElementById('loginError');
        
        try {
            const response = await fetch(`${API_BASE}/auth/login/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();
            if (response.ok) {
                errorDiv.textContent = '';
                errorDiv.style.display = 'none';
                setAuthToken(data.token, data);
            } else {
                errorDiv.textContent = data.error || 'Login failed';
                errorDiv.style.display = 'block';
            }
        } catch (error) {
            errorDiv.textContent = 'Network error. Please try again.';
            errorDiv.style.display = 'block';
        }
    });

    // Signup form
    document.getElementById('signupForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('signupUsername').value;
        const email = document.getElementById('signupEmail').value;
        const password = document.getElementById('signupPassword').value;
        const errorDiv = document.getElementById('signupError');
        
        try {
            const response = await fetch(`${API_BASE}/auth/register/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, email, password })
            });
            const data = await response.json();
            if (response.ok) {
                // Show success message and switch to login tab
                errorDiv.textContent = '';
                errorDiv.style.display = 'none';
                
                // Show success message in a different way
                const successDiv = document.createElement('div');
                successDiv.className = 'error-message';
                successDiv.style.backgroundColor = 'rgba(16, 163, 127, 0.1)';
                successDiv.style.borderColor = 'rgba(16, 163, 127, 0.3)';
                successDiv.style.color = 'var(--accent)';
                successDiv.textContent = 'Account created successfully! Please login.';
                errorDiv.parentNode.insertBefore(successDiv, errorDiv);
                
                // Clear signup form
                document.getElementById('signupUsername').value = '';
                document.getElementById('signupEmail').value = '';
                document.getElementById('signupPassword').value = '';
                
                // Switch to login tab after a short delay
                setTimeout(() => {
                    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
                    document.querySelectorAll('.auth-form').forEach(f => f.classList.remove('active'));
                    document.querySelector('.auth-tab[data-tab="login"]').classList.add('active');
                    document.getElementById('loginForm').classList.add('active');
                    successDiv.remove();
                }, 1500);
            } else {
                errorDiv.textContent = data.error || 'Signup failed';
                errorDiv.style.display = 'block';
                errorDiv.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
                errorDiv.style.borderColor = 'rgba(239, 68, 68, 0.3)';
                errorDiv.style.color = '#ef4444';
            }
        } catch (error) {
            errorDiv.textContent = 'Network error. Please try again.';
            errorDiv.style.display = 'block';
            errorDiv.style.backgroundColor = 'rgba(239, 68, 68, 0.1)';
            errorDiv.style.borderColor = 'rgba(239, 68, 68, 0.3)';
            errorDiv.style.color = '#ef4444';
        }
    });

    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', async () => {
        try {
            await fetch(`${API_BASE}/auth/logout/`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        localStorage.removeItem('authToken');
        authToken = null;
        currentUser = null;
        showAuthModal();
    });

    // Admin button
    document.getElementById('adminBtn').addEventListener('click', () => {
        document.getElementById('appContainer').style.display = 'none';
        document.getElementById('adminPanel').style.display = 'block';
        loadAdminUsers();
    });

    // Admin back button
    document.getElementById('adminBackBtn').addEventListener('click', () => {
        document.getElementById('appContainer').style.display = 'flex';
        document.getElementById('adminPanel').style.display = 'none';
    });

    // Admin logout
    document.getElementById('adminLogoutBtn').addEventListener('click', async () => {
        try {
            await fetch(`${API_BASE}/auth/logout/`, {
                method: 'POST',
                headers: getAuthHeaders()
            });
        } catch (error) {
            console.error('Logout error:', error);
        }
        localStorage.removeItem('authToken');
        authToken = null;
        currentUser = null;
        showAuthModal();
    });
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
    uploadBtn.addEventListener('click', async () => {
        if (!currentChatId) {
            alert('Please select or create a chat first before uploading documents.');
            return;
        }
        uploadModal.classList.add('active');
        // Load documents for the current chat and update document count
        await loadDocumentsForChat(currentChatId);
        await updateCurrentChatDocumentCount();
    });
    closeModal.addEventListener('click', () => uploadModal.classList.remove('active'));
    // Check document count before opening file picker - intercept label click
    const fileInputLabel = document.querySelector('.file-input-label');
    if (fileInputLabel) {
        fileInputLabel.addEventListener('click', handleFileInputClick);
    }
    fileInput.addEventListener('change', handleFileSelection);
    if (documentSelect) {
        documentSelect.addEventListener('change', handleDocumentChange);
    }
    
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
    // Update arrow icon rotation based on sidebar state
    updateMenuToggleArrow();
}

function updateMenuToggleArrow() {
    const menuToggleIcon = menuToggle.querySelector('.arrow-icon');
    if (menuToggleIcon) {
        if (sidebar.classList.contains('hidden')) {
            menuToggleIcon.style.transform = 'rotate(0deg)';
        } else {
            menuToggleIcon.style.transform = 'rotate(90deg)';
        }
    }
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
        const response = await fetch(`${API_BASE}/chat/sessions/`, {
            headers: getAuthHeaders()
        });
        chatSessions = await response.json();
        renderChatHistory();
        
        // Load first chat if available
        if (chatSessions.length > 0 && !currentChatId) {
            selectChat(chatSessions[0].id);
        } else if (chatSessions.length === 0 && !currentChatId) {
            // Show welcome message if no chats exist
            messagesContainer.innerHTML = '';
            showWelcomeMessage();
        }
    } catch (error) {
        console.error('Error loading chat sessions:', error);
    }
}

// Removed updateChatSelectorForUpload and handleChatSelectChange - documents auto-associate with current chat

async function loadDocumentsForChat(chatSessionId) {
    try {
        const response = await fetch(`${API_BASE}/documents/?chat_session_id=${chatSessionId}`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            console.error('Error loading documents for chat');
            documentList.innerHTML = '<p style="color: var(--text-secondary); padding: 10px;">No documents found for this chat.</p>';
            return;
        }
        const chatDocuments = await response.json();
        renderDocumentListForChat(chatDocuments);
    } catch (error) {
        console.error('Error loading documents for chat:', error);
        documentList.innerHTML = '<p style="color: var(--text-secondary); padding: 10px;">Error loading documents.</p>';
    }
}

function renderDocumentListForChat(documents) {
    documentList.innerHTML = '';
    if (documents.length === 0) {
        documentList.innerHTML = '<p style="color: var(--text-secondary); padding: 10px;">No documents uploaded for this chat yet.</p>';
        return;
    }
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

function renderChatHistory() {
    console.log('renderChatHistory called, chatSessions:', chatSessions);
    if (!chatHistory) {
        console.error('chatHistory element not found!');
        return;
    }
    chatHistory.innerHTML = '';
    chatSessions.forEach(session => {
        console.log('Rendering chat session:', session.id, session.title);
        const chatItem = document.createElement('div');
        chatItem.className = `chat-item ${session.id === currentChatId ? 'active' : ''}`;
        
        // Chat header with expand button, title, and delete
        const headerDiv = document.createElement('div');
        headerDiv.className = 'chat-item-header';
        
        const expandBtn = document.createElement('button');
        expandBtn.className = 'chat-item-expand';
        expandBtn.innerHTML = '▶';
        expandBtn.setAttribute('aria-label', 'Expand chat');
        expandBtn.style.display = 'flex';
        expandBtn.style.visibility = 'visible';
        expandBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            chatItem.classList.toggle('expanded');
            console.log('Chat expanded:', chatItem.classList.contains('expanded'));
        });
        
        const titleSpan = document.createElement('span');
        titleSpan.className = 'chat-item-title';
        titleSpan.textContent = escapeHtml(session.title);
        
        // Three dots menu button
        const menuBtn = document.createElement('button');
        menuBtn.className = 'chat-item-menu';
        menuBtn.innerHTML = '⋮';
        menuBtn.setAttribute('aria-label', 'Chat options');
        menuBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleChatMenu(e, session.id, session.title);
        });
        
        // Dropdown menu
        const menuDropdown = document.createElement('div');
        menuDropdown.className = 'chat-item-menu-dropdown';
        menuDropdown.style.display = 'none';
        
        const renameOption = document.createElement('button');
        renameOption.className = 'chat-menu-option';
        renameOption.textContent = 'Rename';
        renameOption.addEventListener('click', (e) => {
            e.stopPropagation();
            menuDropdown.style.display = 'none';
            renameChat(session.id, session.title);
        });
        
        const deleteOption = document.createElement('button');
        deleteOption.className = 'chat-menu-option chat-menu-option-danger';
        deleteOption.textContent = 'Delete';
        deleteOption.addEventListener('click', (e) => {
            e.stopPropagation();
            menuDropdown.style.display = 'none';
            deleteChat(session.id, e);
        });
        
        menuDropdown.appendChild(renameOption);
        menuDropdown.appendChild(deleteOption);
        
        headerDiv.appendChild(expandBtn);
        headerDiv.appendChild(titleSpan);
        headerDiv.appendChild(menuBtn);
        headerDiv.appendChild(menuDropdown);
        console.log('Expand button created and appended:', expandBtn);
        
        // Documents section (collapsible) - always show "Uploaded documents" header when chat is expanded
        const documentsSection = document.createElement('div');
        documentsSection.className = 'chat-item-documents-section';
        
        // Uploaded documents header with toggle
        const uploadedDocsHeader = document.createElement('div');
        uploadedDocsHeader.className = 'uploaded-documents-header';
        uploadedDocsHeader.addEventListener('click', (e) => {
            e.stopPropagation();
            documentsSection.classList.toggle('expanded');
            console.log('Documents section expanded:', documentsSection.classList.contains('expanded'));
        });
        
        const uploadedDocsToggle = document.createElement('span');
        uploadedDocsToggle.className = 'uploaded-documents-toggle';
        uploadedDocsToggle.textContent = '▶';
        
        const uploadedDocsLabel = document.createElement('span');
        uploadedDocsLabel.textContent = 'Uploaded documents';
        
        uploadedDocsHeader.appendChild(uploadedDocsToggle);
        uploadedDocsHeader.appendChild(uploadedDocsLabel);
        
        // Documents content
        const documentsContent = document.createElement('div');
        documentsContent.className = 'uploaded-documents-content';
        
        // Load documents for this session (async)
        loadSessionDocumentsForSidebar(session.id, documentsContent, documentsSection);
        
        documentsSection.appendChild(uploadedDocsHeader);
        documentsSection.appendChild(documentsContent);
        
        chatItem.appendChild(headerDiv);
        chatItem.appendChild(documentsSection);
        
        chatItem.addEventListener('click', (e) => {
            if (!e.target.closest('.chat-item-expand') && 
                !e.target.closest('.chat-item-menu') &&
                !e.target.closest('.chat-item-menu-dropdown') &&
                !e.target.closest('.uploaded-documents-header')) {
                selectChat(session.id);
            }
        });
        
        chatHistory.appendChild(chatItem);
        console.log('Chat item appended to history:', chatItem);
    });
    console.log('Total chat items rendered:', document.querySelectorAll('.chat-item').length);
    console.log('Total expand buttons:', document.querySelectorAll('.chat-item-expand').length);
}

async function loadSessionDocumentsForSidebar(sessionId, container, documentsSection) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            container.innerHTML = '';
            return;
        }
        const session = await response.json();
        
        container.innerHTML = '';
        
        // Only show documents that are actually associated with this chat
        if (session.chat_documents && session.chat_documents.length > 0) {
            session.chat_documents.forEach(cd => {
                const docItem = document.createElement('div');
                docItem.className = 'chat-item-doc';
                const docTitle = cd.document ? cd.document.title : 'Unknown document';
                
                const docLabel = document.createElement('span');
                docLabel.textContent = docTitle;
                docLabel.title = docTitle;
                docLabel.className = 'document-label';
                docLabel.style.flex = '1';
                docLabel.style.minWidth = '0';
                docLabel.style.overflow = 'hidden';
                docLabel.style.textOverflow = 'ellipsis';
                docLabel.style.whiteSpace = 'nowrap';
                
                // Add remove button with trash icon
                const removeBtn = document.createElement('button');
                removeBtn.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
                removeBtn.className = 'document-remove';
                removeBtn.title = 'Remove from chat';
                removeBtn.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    await removeDocumentFromChat(cd.document.id);
                });
                
                docItem.appendChild(docLabel);
                docItem.appendChild(removeBtn);
                
                // Add data attribute for document ID
                docItem.setAttribute('data-document-id', cd.document.id);
                
                // Check if this document is selected (preserve selection state)
                const docId = cd.document.id;
                if (selectedDocumentIds.has(docId)) {
                    docItem.classList.add('selected');
                }
                
                // Make document clickable for selection (but not the remove button)
                docItem.addEventListener('click', async (e) => {
                    e.stopPropagation();
                    // Don't toggle selection if clicking remove button
                    if (e.target === removeBtn || e.target.closest('.document-remove')) {
                        return;
                    }
                    
                    // Toggle document selection
                    const docId = cd.document.id;
                    if (selectedDocumentIds.has(docId)) {
                        selectedDocumentIds.delete(docId);
                        docItem.classList.remove('selected');
                    } else {
                        // Only allow one document to be selected at a time
                        // Deselect all other documents first
                        document.querySelectorAll('.chat-item-doc.selected').forEach(item => {
                            const otherDocId = parseInt(item.getAttribute('data-document-id'));
                            selectedDocumentIds.delete(otherDocId);
                            item.classList.remove('selected');
                        });
                        selectedDocumentIds.clear();
                        selectedDocumentIds.add(docId);
                        docItem.classList.add('selected');
                    }
                });
                
                container.appendChild(docItem);
            });
            
            // Auto-expand documents list if chat is expanded
            if (documentsSection) {
                const chatItem = documentsSection.closest('.chat-item');
                if (chatItem && (chatItem.classList.contains('expanded') || chatItem.classList.contains('active'))) {
                    setTimeout(() => {
                        documentsSection.classList.add('expanded');
                    }, 200);
                }
            }
        }
        // Don't show "No documents" - keep it clean when collapsed
    } catch (error) {
        console.error('Error loading session documents for sidebar:', error);
        container.innerHTML = '';
    }
}

async function addDocumentToChat(sessionId, documentId) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/document/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ document_id: documentId })
        });
        
        if (response.ok) {
            // Reload chat documents to update UI
            await loadChatDocuments(sessionId);
            // Only update the specific chat's sidebar, not all chats
            if (sessionId === currentChatId) {
                const currentChatItem = document.querySelector(`.chat-item.active`);
                if (currentChatItem) {
                    const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
                    if (documentsContent) {
                        await loadSessionDocumentsForSidebar(sessionId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
                    }
                }
            }
            console.log('Document added to chat');
        } else {
            const error = await response.json();
            alert(`Error: ${error.error || 'Failed to add document'}`);
        }
    } catch (error) {
        console.error('Error adding document:', error);
        alert('Failed to add document');
    }
}

async function selectDocumentForChat(documentId) {
    if (!currentChatId) {
        alert('Please select a chat first');
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ document_id: documentId })
        });
        
        if (response.ok) {
            // Reload chat documents to update UI
            await loadChatDocuments(currentChatId);
            alert('Document added to chat successfully!');
        } else {
            const error = await response.json();
            alert(`Error: ${error.error || 'Failed to add document'}`);
        }
    } catch (error) {
        console.error('Error adding document:', error);
        alert('Failed to add document');
    }
}

async function createNewChat() {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/`, {
            method: 'POST',
            headers: getAuthHeaders(),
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
    
    // Auto-expand the selected chat and its documents section
    setTimeout(() => {
        const selectedChatItem = document.querySelector(`.chat-item.active`);
        if (selectedChatItem) {
            // Always expand the chat item to show documents section
            selectedChatItem.classList.add('expanded');
            const documentsSection = selectedChatItem.querySelector('.chat-item-documents-section');
            if (documentsSection) {
                // Wait a bit for documents to load, then auto-expand
                setTimeout(() => {
                    const documentsContent = documentsSection.querySelector('.uploaded-documents-content');
                    if (documentsContent && documentsContent.children.length > 0) {
                        // Auto-expand documents list if documents exist
                        documentsSection.classList.add('expanded');
                        console.log('Auto-expanded documents section');
                    }
                }, 300);
            }
        }
    }, 100);
}

async function loadChatMessages(sessionId) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            headers: getAuthHeaders()
        });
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

function toggleChatMenu(event, sessionId, currentTitle) {
    // Close all other menus first
    document.querySelectorAll('.chat-item-menu-dropdown').forEach(menu => {
        if (menu !== event.target.nextElementSibling) {
            menu.style.display = 'none';
        }
    });
    
    const menu = event.target.nextElementSibling;
    if (menu && menu.classList.contains('chat-item-menu-dropdown')) {
        menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    }
    
    // Close menu when clicking outside
    const closeMenu = (e) => {
        if (!e.target.closest('.chat-item-menu') && !e.target.closest('.chat-item-menu-dropdown')) {
            document.querySelectorAll('.chat-item-menu-dropdown').forEach(m => {
                m.style.display = 'none';
            });
            document.removeEventListener('click', closeMenu);
        }
    };
    
    setTimeout(() => {
        document.addEventListener('click', closeMenu);
    }, 0);
}

async function renameChat(sessionId, currentTitle) {
    const newTitle = prompt('Enter new chat name:', currentTitle);
    
    if (!newTitle || newTitle.trim() === '' || newTitle.trim() === currentTitle) {
        return;
    }
    
    const trimmedTitle = newTitle.trim();
    
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            method: 'PUT',
            headers: getAuthHeaders(),
            body: JSON.stringify({ title: trimmedTitle })
        });
        
        if (response.ok) {
            const updatedSession = await response.json();
            
            // Update in chatSessions array
            const sessionIndex = chatSessions.findIndex(s => s.id === sessionId);
            if (sessionIndex !== -1) {
                chatSessions[sessionIndex].title = trimmedTitle;
            }
            
            // Re-render chat history
            renderChatHistory();
            
            // Update chat title if it's the current chat
            if (currentChatId === sessionId) {
                chatTitle.textContent = trimmedTitle;
            }
        } else {
            alert('Failed to rename chat');
        }
    } catch (error) {
        console.error('Error renaming chat:', error);
        alert('Failed to rename chat');
    }
}

async function deleteChat(sessionId, event) {
    if (event) {
        event.stopPropagation();
    }
    
    const confirmed = await showConfirmation(
        'Delete Chat',
        'Are you sure you want to delete this chat? This action cannot be undone.'
    );
    
    if (!confirmed) {
        return;
    }
    
    try {
        await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        
        chatSessions = chatSessions.filter(s => s.id !== sessionId);
        renderChatHistory();
        
        if (currentChatId === sessionId) {
            currentChatId = null;
            messagesContainer.innerHTML = '';
            chatTitle.textContent = 'New Chat';
            // Show welcome message if no chat is selected
            if (chatSessions.length === 0) {
                showWelcomeMessage();
            }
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
    
    // Clear welcome message if it exists
    clearWelcomeMessage();
    
    // Add user message to UI
    addMessageToUI('user', message, true);
    messageInput.value = '';
    messageInput.style.height = 'auto';
    charCount.textContent = '0';
    
    // Show typing indicator
    const typingId = showTypingIndicator();
    
    // Check if message is document-related
    const isDocumentQuery = isDocumentRelatedQuery(message);
    
    // If it's a document query but no document is selected, prompt user
    if (isDocumentQuery && selectedDocumentIds.size === 0) {
        hideTypingIndicator(typingId);
        addMessageToUI('assistant', 'Please select a document from the "Uploaded documents" section to ask questions about it.', true);
        return;
    }
    
    try {
        // Send selected document IDs to backend (only selected ones will be used for RAG)
        const selectedDocIds = Array.from(selectedDocumentIds);
        
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/message/`, {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({ 
                message: message,
                selected_document_ids: selectedDocIds.length > 0 ? selectedDocIds : null
            })
        });
        
        // Always hide typing indicator before processing response
        hideTypingIndicator(typingId);
        
        if (!response.ok) {
            throw new Error('Response not OK');
        }
        
        const data = await response.json();
        
        if (data.assistant_message) {
            addMessageToUI('assistant', data.assistant_message.content, true);
        } else {
            addMessageToUI('assistant', 'Sorry, I encountered an error. Please try again.', true);
        }
    } catch (error) {
        // Ensure typing indicator is always removed on error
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
    
    // Render markdown for assistant messages
    if (role === 'assistant') {
        contentDiv.innerHTML = renderMarkdown(content);
    } else {
        contentDiv.textContent = content;
    }
    
    messageDiv.appendChild(avatar);
    messageDiv.appendChild(contentDiv);
    messagesContainer.appendChild(messageDiv);
    
    if (scroll) {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }
}

// Simple markdown renderer for basic formatting
function renderMarkdown(text) {
    if (!text) return '';
    
    // Split into lines for processing
    const lines = text.split('\n');
    let html = '';
    let inCodeBlock = false;
    let codeBlockLang = '';
    let codeBlockContent = [];
    let inList = false;
    let listType = null; // 'ul' or 'ol'
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        
        // Handle code blocks
        if (line.trim().startsWith('```')) {
            if (inCodeBlock) {
                // End code block
                const code = codeBlockContent.join('\n');
                html += `<pre><code class="language-${codeBlockLang || 'text'}">${escapeHtml(code)}</code></pre>`;
                codeBlockContent = [];
                inCodeBlock = false;
                codeBlockLang = '';
            } else {
                // Start code block
                if (inList) {
                    html += listType === 'ul' ? '</ul>' : '</ol>';
                    inList = false;
                    listType = null;
                }
                codeBlockLang = line.trim().substring(3).trim();
                inCodeBlock = true;
            }
            continue;
        }
        
        if (inCodeBlock) {
            codeBlockContent.push(line);
            continue;
        }
        
        // Handle headers
        if (line.trim().startsWith('### ')) {
            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
                inList = false;
                listType = null;
            }
            html += `<h3>${escapeHtml(line.trim().substring(4))}</h3>`;
            continue;
        }
        if (line.trim().startsWith('## ')) {
            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
                inList = false;
                listType = null;
            }
            html += `<h2>${escapeHtml(line.trim().substring(3))}</h2>`;
            continue;
        }
        if (line.trim().startsWith('# ')) {
            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
                inList = false;
                listType = null;
            }
            html += `<h1>${escapeHtml(line.trim().substring(2))}</h1>`;
            continue;
        }
        
        // Handle numbered lists
        const numberedMatch = line.match(/^(\d+)\.\s+(.+)$/);
        if (numberedMatch) {
            if (!inList || listType !== 'ol') {
                if (inList) {
                    html += '</ul>';
                }
                html += '<ol>';
                inList = true;
                listType = 'ol';
            }
            html += `<li>${processInlineMarkdown(numberedMatch[2])}</li>`;
            continue;
        }
        
        // Handle bullet lists
        const bulletMatch = line.match(/^[-*]\s+(.+)$/);
        if (bulletMatch) {
            if (!inList || listType !== 'ul') {
                if (inList) {
                    html += '</ol>';
                }
                html += '<ul>';
                inList = true;
                listType = 'ul';
            }
            html += `<li>${processInlineMarkdown(bulletMatch[1])}</li>`;
            continue;
        }
        
        // Close list if we hit a non-list line
        if (inList && line.trim() === '') {
            html += listType === 'ul' ? '</ul>' : '</ol>';
            inList = false;
            listType = null;
        }
        
        // Regular paragraph text
        if (line.trim() === '') {
            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
                inList = false;
                listType = null;
            }
            html += '<br>';
        } else {
            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
                inList = false;
                listType = null;
            }
            html += `<p>${processInlineMarkdown(line)}</p>`;
        }
    }
    
    // Close any open tags
    if (inCodeBlock) {
        const code = codeBlockContent.join('\n');
        html += `<pre><code class="language-${codeBlockLang || 'text'}">${escapeHtml(code)}</code></pre>`;
    }
    if (inList) {
        html += listType === 'ul' ? '</ul>' : '</ol>';
    }
    
    return html || '<p>' + escapeHtml(text) + '</p>';
}

// Process inline markdown (bold, italic, code)
function processInlineMarkdown(text) {
    // Escape HTML first
    let html = escapeHtml(text);
    
    // Inline code (`code`) - do this before other replacements
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // Bold (**text** or __text__) - process these first
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');
    
    // Italic (*text* or _text_) - only match single asterisks/underscores that aren't part of bold
    // Use a simple approach: match *text* that doesn't have adjacent *
    html = html.replace(/\*([^*\n]+?)\*/g, (match, content) => {
        // Skip if this looks like it was part of bold (shouldn't happen after bold processing)
        return '<em>' + content + '</em>';
    });
    html = html.replace(/_([^_\n]+?)_/g, (match, content) => {
        // Skip if this looks like it was part of bold
        return '<em>' + content + '</em>';
    });
    
    return html;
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
    // Remove by ID if provided
    if (id) {
        const indicator = document.getElementById(id);
        if (indicator) {
            indicator.remove();
            return;
        }
    }
    // Fallback: remove any typing indicator found
    const typingIndicator = document.getElementById('typing-indicator');
    if (typingIndicator) {
        typingIndicator.remove();
        return;
    }
    // Also try to find and remove by class within message container
    const messageWithTyping = Array.from(messagesContainer.querySelectorAll('.message')).find(msg => 
        msg.querySelector('.typing-indicator')
    );
    if (messageWithTyping && messageWithTyping.id === 'typing-indicator') {
        messageWithTyping.remove();
    }
}

function showWelcomeMessage() {
    const username = currentUser ? currentUser.username : 'there';
    messagesContainer.innerHTML = `
        <div class="welcome-message">
            <div class="welcome-icon">💬</div>
            <h2>Welcome${username !== 'there' ? `, ${username}` : ''}!</h2>
            <p>Start a conversation by typing a message below, or upload documents to enable RAG-powered responses.</p>
            <div class="welcome-features">
                <div class="welcome-feature">
                    <span class="feature-icon">💡</span>
                    <span>Ask questions and get intelligent responses</span>
                </div>
                <div class="welcome-feature">
                    <span class="feature-icon">📄</span>
                    <span>Upload documents for context-aware answers</span>
                </div>
                <div class="welcome-feature">
                    <span class="feature-icon">🔍</span>
                    <span>Get accurate information from your documents</span>
                </div>
            </div>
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
        const response = await fetch(`${API_BASE}/documents/`, {
            headers: getAuthHeaders()
        });
        documents = await response.json();
        renderDocumentSelect();
        renderDocumentList();
    } catch (error) {
        console.error('Error loading documents:', error);
    }
}

function renderDocumentSelect() {
    if (!documentSelect) return;
    documentSelect.innerHTML = '<option value="">No documents selected</option>';
    documents.forEach(doc => {
        const option = document.createElement('option');
        option.value = doc.id;
        option.textContent = doc.title;
        documentSelect.appendChild(option);
    });
}

async function loadChatDocuments(sessionId) {
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${sessionId}/`, {
            headers: getAuthHeaders()
        });
        const session = await response.json();
        
        // Update cached document count
        currentChatDocumentCount = session.chat_documents ? session.chat_documents.length : 0;
        
        // Clear current selections in hidden select
        if (documentSelect) {
            Array.from(documentSelect.options).forEach(option => {
                option.selected = false;
            });
            
            // Select active documents (for backend tracking)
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
        }
        
        // Don't call renderChatHistory() here - it causes excessive API calls
        // Only update the sidebar for the current chat if needed
        if (sessionId === currentChatId) {
            // Update sidebar documents for current chat only
            const currentChatItem = document.querySelector(`.chat-item.active`);
            if (currentChatItem) {
                const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
                if (documentsContent) {
                    loadSessionDocumentsForSidebar(sessionId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
                }
            }
        }
    } catch (error) {
        console.error('Error loading chat documents:', error);
    }
}

function renderActiveDocuments(chatDocuments) {
    // Documents are now shown directly under each chat in sidebar
    // This function is kept for compatibility but doesn't render anything
    // The actual rendering happens in renderChatHistory()
    // Don't call renderChatHistory() here - it causes excessive API calls
    // Only update if we have a specific chat item to update
    if (currentChatId) {
        const currentChatItem = document.querySelector(`.chat-item.active`);
        if (currentChatItem) {
            const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
            if (documentsContent) {
                loadSessionDocumentsForSidebar(currentChatId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
            }
        }
    }
}

async function removeDocumentFromChat(documentId) {
    if (!currentChatId) return;
    
    // Get document name for better confirmation message
    const currentChatItem = document.querySelector(`.chat-item.active`);
    let docName = 'this document';
    if (currentChatItem) {
        const docItem = currentChatItem.querySelector(`[data-document-id="${documentId}"]`);
        if (docItem) {
            const docLabel = docItem.querySelector('.document-label');
            if (docLabel) {
                docName = `"${docLabel.textContent}"`;
            }
        }
    }
    
    const confirmed = await showConfirmation(
        'Remove Document',
        `Are you sure you want to remove ${docName} from this chat?`
    );
    
    if (!confirmed) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
            method: 'DELETE',
            headers: getAuthHeaders(),
            body: JSON.stringify({ document_id: documentId })
        });
        
        if (response.ok) {
            // Remove from selected documents if it was selected
            selectedDocumentIds.delete(documentId);
            
            // Update document count cache
            currentChatDocumentCount = Math.max(0, currentChatDocumentCount - 1);
            
            // Update document select
            if (documentSelect) {
                const option = Array.from(documentSelect.options).find(
                    opt => opt.value == documentId
                );
                if (option) {
                    option.selected = false;
                }
            }
            
            // Reload chat documents and refresh sidebar
            await loadChatDocuments(currentChatId);
            // Only re-render the specific chat item, not all chats
            const currentChatItem = document.querySelector(`.chat-item.active`);
            if (currentChatItem) {
                const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
                if (documentsContent) {
                    await loadSessionDocumentsForSidebar(currentChatId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
                }
            }
            console.log('Document removed from chat');
        } else {
            alert('Failed to remove document');
        }
    } catch (error) {
        console.error('Error removing document:', error);
        alert('Failed to remove document');
    }
}

// Removed - documents are now under each chat

async function handleDocumentChange() {
    if (!currentChatId) {
        alert('Please create or select a chat first');
        // Clear selections
        Array.from(documentSelect.options).forEach(option => {
            option.selected = false;
        });
        updateDocCount();
        return;
    }
    
    const selectedIds = Array.from(documentSelect.selectedOptions)
        .map(opt => parseInt(opt.value))
        .filter(id => id);
    
    // Get current documents
    let session;
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to load chat session');
        }
        session = await response.json();
    } catch (error) {
        console.error('Error loading session:', error);
        alert('Failed to load chat session');
        return;
    }
    
    const currentDocIds = session.chat_documents 
        ? session.chat_documents.map(cd => cd.document.id)
        : [];
    
    // Add selected documents
    for (const docId of selectedIds) {
        if (!currentDocIds.includes(docId)) {
            try {
                const addResponse = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                    method: 'POST',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ document_id: docId })
                });
                
                if (!addResponse.ok) {
                    const error = await addResponse.json();
                    alert(error.error || 'Failed to add document');
                    // Revert selection
                    const option = Array.from(documentSelect.options).find(opt => opt.value == docId);
                    if (option) option.selected = false;
                } else {
                    console.log(`Document ${docId} added successfully`);
                }
            } catch (error) {
                console.error('Error adding document:', error);
                alert('Failed to add document');
                // Revert selection
                const option = Array.from(documentSelect.options).find(opt => opt.value == docId);
                if (option) option.selected = false;
            }
        }
    }
    
    // Remove unselected documents
    if (session.chat_documents) {
        for (const cd of session.chat_documents) {
            if (!selectedIds.includes(cd.document.id)) {
                try {
                    const deleteResponse = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                        method: 'DELETE',
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ document_id: cd.document.id })
                    });
                    if (deleteResponse.ok) {
                        console.log(`Document ${cd.document.id} removed successfully`);
                    }
                } catch (error) {
                    console.error('Error removing document:', error);
                }
            }
        }
    }
    
    // Reload chat documents to update UI
    await loadChatDocuments(currentChatId);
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

// Update cached document count for current chat
async function updateCurrentChatDocumentCount() {
    if (!currentChatId) {
        currentChatDocumentCount = 0;
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`, {
            headers: getAuthHeaders()
        });
        if (response.ok) {
            const session = await response.json();
            currentChatDocumentCount = session.chat_documents ? session.chat_documents.length : 0;
        }
    } catch (error) {
        console.error('Error updating document count:', error);
    }
}

// Check document count before allowing file picker to open
function handleFileInputClick(e) {
    // Only check if we're in the upload modal
    if (!uploadModal.classList.contains('active')) {
        return;
    }
    
    // Automatically use current chat
    if (!currentChatId) {
        e.preventDefault();
        e.stopPropagation();
        showToast('error', 'No Chat Selected', 'Please select or create a chat first before uploading documents.');
        return false;
    }
    
    // Use cached document count for immediate check
    if (currentChatDocumentCount >= 2) {
        e.preventDefault();
        e.stopPropagation();
        showToast('error', 'Document Limit Reached', 'Maximum 2 documents per chat session. Please remove a document first before uploading a new one.');
        return false;
    }
    
    // If check passes, allow the natural click behavior to proceed
    // Don't prevent default, let the label's 'for' attribute work naturally
}

async function handleFileSelection() {
    const file = fileInput.files[0];
    if (!file) return;
    
    // Update file name display
    const fileInputText = document.getElementById('fileInputText');
    if (fileInputText) {
        fileInputText.textContent = file.name;
    }
    
    // Automatically use current chat
    if (!currentChatId) {
        showToast('error', 'No Chat Selected', 'Please select or create a chat first before uploading documents.');
        fileInput.value = ''; // Clear file selection
        if (fileInputText) fileInputText.textContent = 'No file chosen';
        return;
    }
    
    // Double-check if chat already has 2 documents (in case check was bypassed)
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            showToast('error', 'Error', 'Failed to check document count. Please try again.');
            fileInput.value = '';
            if (fileInputText) fileInputText.textContent = 'No file chosen';
            return;
        }
        
        const session = await response.json();
        const documentCount = session.chat_documents ? session.chat_documents.length : 0;
        
        if (documentCount >= 2) {
            showToast('error', 'Document Limit Reached', 'Maximum 2 documents per chat session. Please remove a document first before uploading a new one.');
            fileInput.value = ''; // Clear file selection
            if (fileInputText) fileInputText.textContent = 'No file chosen';
            return;
        }
        
        // If check passes, proceed with upload
        await handleFileUpload();
    } catch (error) {
        console.error('Error checking document count:', error);
        showToast('error', 'Error', 'Failed to check document count. Please try again.');
        fileInput.value = '';
        if (fileInputText) fileInputText.textContent = 'No file chosen';
    }
}

async function handleFileUpload() {
    const file = fileInput.files[0];
    if (!file) return;
    
    // Automatically use current chat
    if (!currentChatId) {
        showToast('error', 'No Chat Selected', 'Please select or create a chat first before uploading documents.');
        return;
    }
    
    const title = document.getElementById('documentTitle').value || file.name;
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('chat_session_id', currentChatId);
    
    try {
        const response = await fetch(`${API_BASE}/documents/`, {
            method: 'POST',
            headers: getAuthHeadersForFormData(),
            body: formData
        });
        
        if (response.ok) {
            const newDoc = await response.json();
            
            // Update document count cache
            currentChatDocumentCount += 1;
            
            // Reload documents for the current chat
            await loadDocumentsForChat(currentChatId);
            
            // Reload chat documents to show the new document in sidebar
            await loadChatDocuments(currentChatId);
            // Only update the current chat's sidebar, not all chats
            const currentChatItem = document.querySelector(`.chat-item.active`);
            if (currentChatItem) {
                const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
                if (documentsContent) {
                    await loadSessionDocumentsForSidebar(currentChatId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
                }
            }
            
            fileInput.value = '';
            const fileInputText = document.getElementById('fileInputText');
            if (fileInputText) fileInputText.textContent = 'No file chosen';
            document.getElementById('documentTitle').value = '';
            uploadModal.classList.remove('active');
            showToast('success', 'Success', 'Document uploaded and processed successfully!');
        } else {
            const error = await response.json();
            showToast('error', 'Upload Failed', error.error || 'Failed to upload document');
        }
    } catch (error) {
        console.error('Error uploading document:', error);
        showToast('error', 'Upload Failed', 'Failed to upload document. Please try again.');
    }
}

function renderDocumentList() {
    // This function is now replaced by renderDocumentListForChat
    // which filters documents by chat session
    // Keep for backward compatibility but it won't be used in upload modal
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

async function showDocumentSelectionModal() {
    if (!currentChatId) {
        alert('Please create or select a chat first');
        return;
    }
    
    // Get current chat documents
    let currentDocIds = [];
    try {
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`, {
            headers: getAuthHeaders()
        });
        const session = await response.json();
        currentDocIds = session.chat_documents 
            ? session.chat_documents.map(cd => cd.document.id)
            : [];
    } catch (error) {
        console.error('Error loading current documents:', error);
    }
    
    // Create modal content
    const modalContent = `
        <div style="padding: 20px;">
            <h3 style="margin-bottom: 16px;">Select Documents for This Chat (Max 2)</h3>
            <div style="max-height: 400px; overflow-y: auto; margin-bottom: 16px;">
                ${documents.length === 0 
                    ? '<p style="color: var(--text-secondary);">No documents available. Please upload documents first.</p>'
                    : documents.map(doc => {
                        const isSelected = currentDocIds.includes(doc.id);
                        return `
                            <div style="padding: 10px; margin: 8px 0; background: var(--bg-tertiary); border-radius: 6px; display: flex; align-items: center; gap: 12px;">
                                <input type="checkbox" 
                                       id="doc-${doc.id}" 
                                       ${isSelected ? 'checked' : ''} 
                                       ${!isSelected && currentDocIds.length >= 2 ? 'disabled' : ''}
                                       style="cursor: pointer;">
                                <label for="doc-${doc.id}" style="flex: 1; cursor: pointer;">
                                    📄 ${escapeHtml(doc.title)}
                                </label>
                            </div>
                        `;
                    }).join('')
                }
            </div>
            <div style="display: flex; gap: 12px; justify-content: flex-end;">
                <button id="cancelDocSelect" style="padding: 8px 16px; background: var(--bg-tertiary); border: 1px solid var(--border); border-radius: 6px; color: var(--text-primary); cursor: pointer;">Cancel</button>
                <button id="saveDocSelect" style="padding: 8px 16px; background: var(--accent); border: none; border-radius: 6px; color: white; cursor: pointer;">Save</button>
            </div>
        </div>
    `;
    
    // Create and show modal
    const modal = document.createElement('div');
    modal.className = 'modal active';
    modal.style.zIndex = '3000';
    const modalInner = document.createElement('div');
    modalInner.className = 'modal-content';
    modalInner.innerHTML = modalContent;
    modal.appendChild(modalInner);
    document.body.appendChild(modal);
    
    // Event listeners
    document.getElementById('cancelDocSelect').addEventListener('click', () => {
        document.body.removeChild(modal);
    });
    
    document.getElementById('saveDocSelect').addEventListener('click', async () => {
        const selectedIds = Array.from(modal.querySelectorAll('input[type="checkbox"]:checked'))
            .map(cb => parseInt(cb.id.replace('doc-', '')));
        
        // Update documents
        await updateChatDocuments(selectedIds);
        
        document.body.removeChild(modal);
    });
    
    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            document.body.removeChild(modal);
        }
    });
}

async function updateChatDocuments(selectedIds) {
    if (!currentChatId) return;
    
    try {
        // Get current documents
        const response = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/`);
        const session = await response.json();
        const currentDocIds = session.chat_documents 
            ? session.chat_documents.map(cd => cd.document.id)
            : [];
        
        // Add new documents
        for (const docId of selectedIds) {
            if (!currentDocIds.includes(docId)) {
                try {
                    const addResponse = await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                        method: 'POST',
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ document_id: docId })
                    });
                    
                    if (!addResponse.ok) {
                        const error = await addResponse.json();
                        console.error('Error adding document:', error);
                    } else {
                        console.log(`Document ${docId} added and activated`);
                    }
                } catch (error) {
                    console.error('Error adding document:', error);
                }
            }
        }
        
        // Remove unselected documents
        for (const cd of session.chat_documents || []) {
            if (!selectedIds.includes(cd.document.id)) {
                try {
                    await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                        method: 'DELETE',
                        headers: getAuthHeaders(),
                        body: JSON.stringify({ document_id: cd.document.id })
                    });
                } catch (error) {
                    console.error('Error removing document:', error);
                }
            }
        }
        
        // Reload chat documents to update UI
        await loadChatDocuments(currentChatId);
        alert('Documents updated successfully!');
    } catch (error) {
        console.error('Error updating documents:', error);
        alert('Failed to update documents');
    }
}

async function deleteDocument(docId) {
    const confirmed = await showConfirmation(
        'Delete Document',
        'Are you sure you want to delete this document? This will permanently remove it and cannot be undone.'
    );
    
    if (!confirmed) {
        return;
    }
    
    try {
        // Use current chat
        if (currentChatId) {
            // Remove from chat first
            try {
                await fetch(`${API_BASE}/chat/sessions/${currentChatId}/document/`, {
                    method: 'DELETE',
                    headers: getAuthHeaders(),
                    body: JSON.stringify({ document_id: docId })
                });
            } catch (error) {
                console.error('Error removing document from chat:', error);
            }
        }
        
        // Then delete the document itself
        const response = await fetch(`${API_BASE}/documents/${docId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        
        if (response.ok) {
            // Remove from documents array
            documents = documents.filter(d => d.id !== docId);
            
            // Update UI
            renderDocumentSelect();
            
            // Reload documents for the current chat in upload modal
            if (currentChatId) {
                await loadDocumentsForChat(currentChatId);
            }
            
            // Reload chat documents in sidebar
            if (currentChatId) {
                await loadChatDocuments(currentChatId);
                // Only update the current chat's sidebar, not all chats
                const currentChatItem = document.querySelector(`.chat-item.active`);
                if (currentChatItem) {
                    const documentsContent = currentChatItem.querySelector('.uploaded-documents-content');
                    if (documentsContent) {
                        await loadSessionDocumentsForSidebar(currentChatId, documentsContent, currentChatItem.querySelector('.chat-item-documents-section'));
                    }
                }
            }
            
            alert('Document deleted successfully');
        } else {
            const error = await response.json();
            alert(`Error: ${error.error || 'Failed to delete document'}`);
        }
    } catch (error) {
        console.error('Error deleting document:', error);
        alert('Failed to delete document');
    }
}

// Toast Notification Functions
function showToast(type, title, message, duration = 5000) {
    const container = document.getElementById('toastContainer');
    if (!container) {
        // Fallback to alert if toast container doesn't exist
        alert(`${title}: ${message}`);
        return;
    }
    
    // Remove any existing toasts first (only show one at a time in center)
    const existingToasts = container.querySelectorAll('.toast');
    existingToasts.forEach(toast => removeToast(toast));
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icon = type === 'error' ? '⚠️' : type === 'success' ? '✓' : 'ℹ️';
    
    toast.innerHTML = `
        <span class="toast-icon">${icon}</span>
        <div class="toast-content">
            <div class="toast-title">${escapeHtml(title)}</div>
            <div class="toast-message">${escapeHtml(message)}</div>
        </div>
        <button class="toast-close" aria-label="Close">×</button>
    `;
    
    container.appendChild(toast);
    
    // Auto-remove after duration
    const autoRemove = setTimeout(() => {
        removeToast(toast);
    }, duration);
    
    // Manual close button
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
        clearTimeout(autoRemove);
        removeToast(toast);
    });
    
    return toast;
}

function removeToast(toast) {
    toast.classList.add('hiding');
    setTimeout(() => {
        if (toast.parentNode) {
            toast.parentNode.removeChild(toast);
        }
    }, 300);
}

// Confirmation Modal Functions
function showConfirmation(title, message) {
    return new Promise((resolve) => {
        const modal = document.getElementById('confirmationModal');
        const titleEl = document.getElementById('confirmationTitle');
        const messageEl = document.getElementById('confirmationMessage');
        const cancelBtn = document.getElementById('confirmationCancel');
        const confirmBtn = document.getElementById('confirmationConfirm');
        
        if (!modal || !titleEl || !messageEl || !cancelBtn || !confirmBtn) {
            // Fallback to native confirm if modal elements don't exist
            resolve(confirm(message));
            return;
        }
        
        titleEl.textContent = title;
        messageEl.textContent = message;
        
        modal.classList.add('active');
        
        const cleanup = () => {
            modal.classList.remove('active');
            cancelBtn.removeEventListener('click', onCancel);
            confirmBtn.removeEventListener('click', onConfirm);
            document.removeEventListener('keydown', onEscape);
        };
        
        const onCancel = () => {
            cleanup();
            resolve(false);
        };
        
        const onConfirm = () => {
            cleanup();
            resolve(true);
        };
        
        const onEscape = (e) => {
            if (e.key === 'Escape') {
                onCancel();
            }
        };
        
        cancelBtn.addEventListener('click', onCancel);
        confirmBtn.addEventListener('click', onConfirm);
        document.addEventListener('keydown', onEscape);
        
        // Close on backdrop click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                onCancel();
            }
        });
    });
}

// Utility Functions
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Check if a query is document-related
function isDocumentRelatedQuery(message) {
    const lowerMessage = message.toLowerCase();
    const documentKeywords = [
        'document', 'doc', 'file', 'pdf', 'text', 'content', 'context',
        'what is', 'explain', 'describe', 'tell me about', 'what does',
        'information', 'details', 'summary', 'analyze', 'review'
    ];
    
    // Check if message contains document-related keywords
    const hasDocumentKeyword = documentKeywords.some(keyword => lowerMessage.includes(keyword));
    
    // Also check for questions that seem document-specific
    const questionPatterns = [
        /what (is|are|does|do|was|were)/i,
        /explain/i,
        /describe/i,
        /tell me (about|what)/i,
        /what (does|do|is|are)/i
    ];
    
    const hasQuestionPattern = questionPatterns.some(pattern => pattern.test(message));
    
    // If it's a casual greeting or conversation, it's not document-related
    const casualPatterns = [
        /^(hi|hello|hey|thanks|thank you|bye|goodbye)/i,
        /^how are you/i,
        /^what's up/i
    ];
    
    const isCasual = casualPatterns.some(pattern => pattern.test(message.trim()));
    
    // Return true if it has document keywords or question patterns, but not if it's casual
    return (hasDocumentKeyword || hasQuestionPattern) && !isCasual;
}

// Admin Panel Functions
async function loadAdminUsers() {
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            if (response.status === 403) {
                alert('You do not have admin access');
                document.getElementById('appContainer').style.display = 'flex';
                document.getElementById('adminPanel').style.display = 'none';
                return;
            }
            throw new Error('Failed to load users');
        }
        const users = await response.json();
        renderAdminUsers(users);
    } catch (error) {
        console.error('Error loading admin users:', error);
        alert('Failed to load users');
    }
}

function renderAdminUsers(users) {
    const container = document.getElementById('adminUsersList');
    container.innerHTML = '';
    
    if (users.length === 0) {
        container.innerHTML = '<p>No users found</p>';
        return;
    }
    
    users.forEach(user => {
        const userDiv = document.createElement('div');
        userDiv.className = 'admin-item';
        userDiv.innerHTML = `
            <div class="admin-item-info">
                <strong>${user.username}</strong> (${user.email || 'No email'})
                <div class="admin-item-meta">
                    Chats: ${user.chat_count} | Documents: ${user.document_count} | Joined: ${new Date(user.date_joined).toLocaleDateString()}
                </div>
            </div>
            <div class="admin-item-actions">
                <button class="admin-action-btn" onclick="viewUserChats(${user.id}, '${user.username}')">View Chats</button>
                <button class="admin-action-btn admin-delete-btn" onclick="deleteUser(${user.id}, '${user.username}')">Delete User</button>
            </div>
        `;
        container.appendChild(userDiv);
    });
}

async function viewUserChats(userId, username) {
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/${userId}/chats/`, {
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to load chats');
        }
        const data = await response.json();
        renderUserChats(data, username);
    } catch (error) {
        console.error('Error loading user chats:', error);
        alert('Failed to load chats');
    }
}

function renderUserChats(data, username) {
    const section = document.getElementById('userChatsSection');
    const title = document.getElementById('userChatsTitle');
    const container = document.getElementById('adminUserChatsList');
    
    title.textContent = `Chats for ${username}`;
    section.style.display = 'block';
    container.innerHTML = '';
    
    if (data.chats.length === 0) {
        container.innerHTML = '<p>No chats found for this user</p>';
        return;
    }
    
    data.chats.forEach(chat => {
        const chatDiv = document.createElement('div');
        chatDiv.className = 'admin-item';
        chatDiv.innerHTML = `
            <div class="admin-item-info">
                <strong>${chat.title}</strong>
                <div class="admin-item-meta">
                    Messages: ${chat.message_count} | Updated: ${new Date(chat.updated_at).toLocaleString()}
                </div>
            </div>
            <div class="admin-item-actions">
                <button class="admin-action-btn admin-delete-btn" onclick="deleteChat(${chat.id})">Delete Chat</button>
            </div>
        `;
        container.appendChild(chatDiv);
    });
    
    // Scroll to chats section
    section.scrollIntoView({ behavior: 'smooth' });
}

async function deleteChat(chatId) {
    if (!confirm('Are you sure you want to delete this chat? This action cannot be undone.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/auth/admin/chats/${chatId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            throw new Error('Failed to delete chat');
        }
        alert('Chat deleted successfully');
        // Reload current view
        const userChatsSection = document.getElementById('userChatsSection');
        if (userChatsSection.style.display !== 'none') {
            // Find which user we're viewing
            const title = document.getElementById('userChatsTitle').textContent;
            const match = title.match(/Chats for (.+)/);
            if (match) {
                // Reload users to get updated chat counts
                loadAdminUsers();
            }
        }
    } catch (error) {
        console.error('Error deleting chat:', error);
        alert('Failed to delete chat');
    }
}

async function deleteUser(userId, username) {
    if (!confirm(`Are you sure you want to delete user "${username}" and ALL their data (chats, messages, documents)? This action cannot be undone.`)) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE}/auth/admin/users/${userId}/`, {
            method: 'DELETE',
            headers: getAuthHeaders()
        });
        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error || 'Failed to delete user');
        }
        alert('User and all associated data deleted successfully');
        loadAdminUsers();
        // Hide user chats section if it was showing this user's chats
        document.getElementById('userChatsSection').style.display = 'none';
    } catch (error) {
        console.error('Error deleting user:', error);
        alert(error.message || 'Failed to delete user');
    }
}

