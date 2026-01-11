import os
import re
from typing import List, Optional
from django.conf import settings
from documents.models import Document, DocumentChunk
from sentence_transformers import SentenceTransformer
import numpy as np
from openai import OpenAI
import PyPDF2
from docx import Document as DocxDocument

# Initialize embedding model (lazy loading)
_embedding_model = None


def get_embedding_model():
    """Lazy load the embedding model."""
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer(settings.EMBEDDING_MODEL)
    return _embedding_model


class RAGService:
    """Service for RAG (Retrieval-Augmented Generation) operations."""

    def __init__(self):
        self.embedding_model = get_embedding_model()
        self.client = OpenAI(
            api_key=settings.GROQ_API_KEY,
            base_url=settings.GROQ_API_BASE
        )

    def extract_text_from_pdf(self, file_path):
        """Extract text from PDF file."""
        text = ""
        try:
            with open(file_path, 'rb') as file:
                pdf_reader = PyPDF2.PdfReader(file)
                for page in pdf_reader.pages:
                    text += page.extract_text() + "\n"
        except Exception as e:
            raise Exception(f"Error reading PDF: {str(e)}")
        return text

    def extract_text_from_docx(self, file_path):
        """Extract text from DOCX file."""
        try:
            doc = DocxDocument(file_path)
            text = "\n".join([paragraph.text for paragraph in doc.paragraphs])
            return text
        except Exception as e:
            raise Exception(f"Error reading DOCX: {str(e)}")

    def extract_text_from_txt(self, file_path):
        """Extract text from TXT file."""
        try:
            with open(file_path, 'r', encoding='utf-8') as file:
                return file.read()
        except Exception as e:
            raise Exception(f"Error reading TXT: {str(e)}")

    def chunk_text(self, text, chunk_size=500, chunk_overlap=50):
        """Split text into overlapping chunks."""
        chunks = []
        words = text.split()
        
        if len(words) <= chunk_size:
            return [text]

        i = 0
        while i < len(words):
            chunk_words = words[i:i + chunk_size]
            chunk = ' '.join(chunk_words)
            chunks.append(chunk)
            i += chunk_size - chunk_overlap

        return chunks

    def generate_embedding(self, text):
        """Generate embedding vector for text."""
        embedding = self.embedding_model.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    def process_document(self, document: Document):
        """Process a document: extract text, chunk, and generate embeddings."""
        file_path = document.file.path

        # Extract text based on file type
        if document.file_type == 'pdf':
            text = self.extract_text_from_pdf(file_path)
        elif document.file_type == 'docx':
            text = self.extract_text_from_docx(file_path)
        elif document.file_type == 'txt':
            text = self.extract_text_from_txt(file_path)
        else:
            raise Exception(f"Unsupported file type: {document.file_type}")

        if not text.strip():
            raise Exception("No text extracted from document")

        # Chunk the text
        chunks = self.chunk_text(
            text,
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP
        )

        # Delete existing chunks
        DocumentChunk.objects.filter(document=document).delete()

        # Create chunks with embeddings
        for idx, chunk in enumerate(chunks):
            embedding = self.generate_embedding(chunk)
            DocumentChunk.objects.create(
                document=document,
                chunk_index=idx,
                content=chunk,
                embedding=embedding
            )

    def retrieve_context(self, query: str, documents: List[Document], top_k: int = 5):
        """Retrieve relevant context chunks from documents.
        
        Returns:
            tuple: (context_string, max_similarity_score) or (None, 0.0) if no context
        """
        if not documents:
            return None, 0.0

        # Generate query embedding
        query_embedding = self.generate_embedding(query)

        # Get all chunks from documents
        all_chunks = DocumentChunk.objects.filter(
            document__in=documents
        ).select_related('document')

        if not all_chunks.exists():
            return None, 0.0

        # Calculate similarity scores
        chunk_scores = []
        for chunk in all_chunks:
            if chunk.embedding:
                chunk_embedding = np.array(chunk.embedding)
                similarity = np.dot(query_embedding, chunk_embedding) / (
                    np.linalg.norm(query_embedding) * np.linalg.norm(chunk_embedding)
                )
                chunk_scores.append((chunk, similarity))

        # Sort by similarity and get top_k
        chunk_scores.sort(key=lambda x: x[1], reverse=True)
        top_chunks = [chunk for chunk, score in chunk_scores[:top_k]]
        
        # Get the highest similarity score (relevance indicator)
        max_similarity = chunk_scores[0][1] if chunk_scores else 0.0

        # Format context
        context_parts = []
        for chunk in top_chunks:
            context_parts.append(f"[From {chunk.document.title}]\n{chunk.content}")

        return "\n\n".join(context_parts), max_similarity

    def compress_context(self, text: str, max_words: int) -> str:
        """Compress context to fit within word limit."""
        words = text.split()
        if len(words) <= max_words:
            return text
        
        # Simple truncation (in production, use summarization)
        truncated = ' '.join(words[:max_words])
        return truncated + "..."

    def count_words(self, text: str) -> int:
        """Count words in text."""
        return len(text.split())

    def is_story_request(self, message: str) -> bool:
        """Detect if the message is asking for a story."""
        story_keywords = ['story', 'tale', 'narrative', 'write a', 'tell me a']
        message_lower = message.lower()
        return any(keyword in message_lower for keyword in story_keywords)

    def generate_response(
        self,
        user_message: str,
        chat_history,
        rag_context: Optional[str] = None,
        user_memory: List[str] = None,
        context_relevance: float = 0.0
    ) -> str:
        """Generate AI response using RAG and memory."""
        from memory.services import MemoryService

        # Get user memory
        if user_memory is None:
            memory_service = MemoryService()
            user_id = None
            if chat_history and chat_history.exists():
                first_msg = chat_history.first()
                if first_msg and hasattr(first_msg, 'chat_session'):
                    user_id = first_msg.chat_session.user.id
            if user_id:
                memory_text = memory_service.get_memory_text(user_id)
            else:
                memory_text = ""
        else:
            memory_text = "\n".join([f"- {m}" for m in user_memory]) if user_memory else ""

        # Build system prompt
        system_prompt = """You are a helpful AI assistant. Answer questions accurately and concisely.
When provided with document context, prioritize that information in your responses.
When provided with user memory/facts, remember and reference them appropriately.
Keep responses concise and relevant."""

        if memory_text:
            system_prompt += f"\n\nUser-provided facts to remember:\n{memory_text}"

        # Build messages
        messages = [{"role": "system", "content": system_prompt}]

        # Add chat history (compressed if needed)
        history_messages = list(chat_history.order_by('created_at'))
        total_history_words = sum(self.count_words(msg.content) for msg in history_messages)
        
        # Compress history if too long
        max_history_words = 500
        if total_history_words > max_history_words:
            # Keep recent messages, compress older ones
            recent_count = min(10, len(history_messages))
            history_messages = history_messages[-recent_count:]

        for msg in history_messages:
            messages.append({
                "role": msg.role,
                "content": msg.content
            })

        # Add RAG context if available
        if rag_context:
            context_prompt = f"""Use the following document context to answer the question. 
If the context doesn't contain relevant information, answer based on your general knowledge.

Document Context:
{rag_context}

Question: {user_message}"""
            messages.append({"role": "user", "content": context_prompt})
        else:
            messages.append({"role": "user", "content": user_message})

        # Determine max words based on context relevance
        is_story = self.is_story_request(user_message)
        
        # If we have high-relevance RAG context, allow longer responses
        has_relevant_context = rag_context and context_relevance > 0.5
        if has_relevant_context:
            # High relevance = valid answer from documents, allow longer response
            max_words = 500 if not is_story else settings.MAX_STORY_WORDS  # Increased from 300 to 500
        else:
            # Low relevance or no context = might hallucinate, limit to 100 words
            max_words = settings.MAX_RESPONSE_WORDS if not is_story else settings.MAX_STORY_WORDS

        # Generate response
        try:
            # Adjust max_tokens based on max_words - allow more tokens for longer responses
            # Rough estimate: 1 word ≈ 1.3 tokens, so multiply by 2 for safety and to allow complete responses
            if has_relevant_context:
                # For high-relevance, allow up to 4000 tokens (enough for ~3000 words)
                max_tokens = min(int(max_words * 2), 4000)
            else:
                max_tokens = min(int(max_words * 1.5), 500)  # Keep 500 for low-relevance
            
            response = self.client.chat.completions.create(
                model=settings.GROQ_MODEL,
                messages=messages,
                temperature=0.7,
                max_tokens=max_tokens
            )

            ai_response = response.choices[0].message.content.strip()

            # Handle word limit based on context relevance
            word_count = self.count_words(ai_response)
            
            # Only add disclaimer if we have RAG context but low relevance (might hallucinate)
            if rag_context and not has_relevant_context:
                # Low relevance context - add disclaimer and limit to 100 words
                if word_count > max_words:
                    words = ai_response.split()
                    # Try to find a good breaking point (end of sentence)
                    truncated = ' '.join(words[:max_words])
                    # Find last sentence ending
                    last_period = truncated.rfind('.')
                    last_exclamation = truncated.rfind('!')
                    last_question = truncated.rfind('?')
                    last_sentence_end = max(last_period, last_exclamation, last_question)
                    
                    if last_sentence_end > max_words * 0.7:  # If we found a sentence end reasonably close
                        truncated = truncated[:last_sentence_end + 1]
                    else:
                        truncated = ' '.join(words[:max_words])
                    
                    ai_response = truncated
                else:
                    # Response is already short, use as is
                    ai_response = ai_response
            elif word_count > max_words:
                # High relevance or no context - truncate at sentence boundary if needed
                # But be more lenient - only truncate if significantly over limit
                # Allow 10% overage to avoid cutting off mid-sentence
                if word_count > max_words * 1.1:
                    words = ai_response.split()
                    truncated = ' '.join(words[:int(max_words * 1.1)])  # Allow 10% overage
                    
                    # Try to find a good breaking point - look for sentence endings, code block endings, or list endings
                    # Check for code block endings first (most important for code)
                    code_block_end = truncated.rfind('```')
                    if code_block_end > 0:
                        # Find the end of the code block (after the closing ```)
                        end_marker = truncated.find('```', code_block_end + 3)
                        if end_marker > 0:
                            best_break = end_marker + 3
                        else:
                            # Code block not closed, don't truncate in middle
                            # Look for other break points instead
                            best_break = -1
                    else:
                        best_break = -1
                    
                    # Find last sentence ending
                    last_period = truncated.rfind('.')
                    last_exclamation = truncated.rfind('!')
                    last_question = truncated.rfind('?')
                    last_sentence_end = max(last_period, last_exclamation, last_question)
                    
                    # Also check for list item endings (newline followed by number or bullet)
                    last_newline = truncated.rfind('\n')
                    
                    # Choose the best breaking point
                    if best_break < 0:
                        if last_sentence_end > max_words * 0.7:  # Prefer sentence endings
                            best_break = last_sentence_end + 1
                        elif last_newline > max_words * 0.6:  # Then newlines
                            best_break = last_newline
                    
                    if best_break > 0:
                        ai_response = truncated[:best_break].strip()
                    else:
                        # Fallback: just truncate at word boundary but allow the 10% overage
                        ai_response = ' '.join(words[:int(max_words * 1.1)])
                # If within 10% of limit, don't truncate - let it be slightly over

            return ai_response

        except Exception as e:
            return f"I apologize, but I encountered an error: {str(e)}. Please try again."

