/**
 * Chat History Manager - Handles persistence of chat messages and sessions
 */

import { store, StoredChatMessage, ChatSession } from './store';

// Control logging
const LOG_ENABLED = process.type === 'browser';

class ChatHistoryManager {
  private currentSessionId: string | null = null;
  private maxMessagesPerSession: number = 100;
  private maxSessions: number = 50;

  constructor() {
    this.initializeSession();
  }

  /**
   * Generate a unique ID
   */
  private generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Initialize or resume a chat session
   */
  public initializeSession(): string {
    let sessionId = (store as any).get('currentSessionId') as string | null;
    
    if (!sessionId) {
      sessionId = this.createNewSession();
    } else {
      // Verify session exists
      const sessions = this.getSessions();
      if (!sessions.find(s => s.id === sessionId)) {
        sessionId = this.createNewSession();
      }
    }

    this.currentSessionId = sessionId;
    return sessionId;
  }

  /**
   * Create a new chat session
   */
  public createNewSession(title?: string): string {
    const sessionId = this.generateId('session');
    const now = Date.now();

    const session: ChatSession = {
      id: sessionId,
      startedAt: now,
      lastMessageAt: now,
      messageCount: 0,
      title: title || `Chat ${new Date(now).toLocaleDateString()}`
    };

    const sessions = this.getSessions();
    sessions.unshift(session);

    // Trim old sessions
    while (sessions.length > this.maxSessions) {
      const oldSession = sessions.pop();
      if (oldSession) {
        this.deleteSessionMessages(oldSession.id);
      }
    }

    (store as any).set('chatSessions', sessions);
    (store as any).set('currentSessionId', sessionId);
    this.currentSessionId = sessionId;

    if (LOG_ENABLED) console.log(`Created new chat session: ${sessionId}`);
    return sessionId;
  }

  /**
   * Get all chat sessions
   */
  public getSessions(): ChatSession[] {
    return (store as any).get('chatSessions') as ChatSession[] || [];
  }

  /**
   * Get current session ID
   */
  public getCurrentSessionId(): string {
    if (!this.currentSessionId) {
      this.initializeSession();
    }
    return this.currentSessionId!;
  }

  /**
   * Get current session
   */
  public getCurrentSession(): ChatSession | null {
    const sessions = this.getSessions();
    return sessions.find(s => s.id === this.currentSessionId) || null;
  }

  /**
   * Add a message to the current session
   */
  public addMessage(
    role: 'user' | 'assistant' | 'system',
    content: string,
    mcpUsed?: string[]
  ): StoredChatMessage {
    const sessionId = this.getCurrentSessionId();
    const message: StoredChatMessage = {
      id: this.generateId('msg'),
      role,
      content,
      timestamp: Date.now(),
      mcpUsed,
      sessionId
    };

    const history = this.getAllMessages();
    history.push(message);

    // Trim old messages if needed (keep last N messages per session)
    const sessionMessages = history.filter(m => m.sessionId === sessionId);
    if (sessionMessages.length > this.maxMessagesPerSession) {
      const toRemove = sessionMessages.length - this.maxMessagesPerSession;
      const idsToRemove = new Set(sessionMessages.slice(0, toRemove).map(m => m.id));
      const filteredHistory = history.filter(m => !idsToRemove.has(m.id));
      (store as any).set('chatHistory', filteredHistory);
    } else {
      (store as any).set('chatHistory', history);
    }

    // Update session metadata
    this.updateSessionMetadata(sessionId, message.timestamp);

    if (LOG_ENABLED) console.log(`Added ${role} message to session ${sessionId}`);
    return message;
  }

  /**
   * Update session metadata after adding a message
   */
  private updateSessionMetadata(sessionId: string, timestamp: number): void {
    const sessions = this.getSessions();
    const session = sessions.find(s => s.id === sessionId);
    
    if (session) {
      session.lastMessageAt = timestamp;
      session.messageCount++;
      (store as any).set('chatSessions', sessions);
    }
  }

  /**
   * Get all messages from storage
   */
  public getAllMessages(): StoredChatMessage[] {
    return (store as any).get('chatHistory') as StoredChatMessage[] || [];
  }

  /**
   * Get messages for the current session
   */
  public getCurrentSessionMessages(): StoredChatMessage[] {
    const sessionId = this.getCurrentSessionId();
    return this.getSessionMessages(sessionId);
  }

  /**
   * Get messages for a specific session
   */
  public getSessionMessages(sessionId: string): StoredChatMessage[] {
    const history = this.getAllMessages();
    return history
      .filter(m => m.sessionId === sessionId)
      .sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * Delete messages for a specific session
   */
  public deleteSessionMessages(sessionId: string): void {
    const history = this.getAllMessages();
    const filtered = history.filter(m => m.sessionId !== sessionId);
    (store as any).set('chatHistory', filtered);
  }

  /**
   * Delete a specific session and its messages
   */
  public deleteSession(sessionId: string): void {
    // Delete messages
    this.deleteSessionMessages(sessionId);

    // Delete session
    const sessions = this.getSessions();
    const filtered = sessions.filter(s => s.id !== sessionId);
    (store as any).set('chatSessions', filtered);

    // If we deleted the current session, create a new one
    if (sessionId === this.currentSessionId) {
      if (filtered.length > 0) {
        this.currentSessionId = filtered[0].id;
        (store as any).set('currentSessionId', this.currentSessionId);
      } else {
        this.createNewSession();
      }
    }

    if (LOG_ENABLED) console.log(`Deleted session: ${sessionId}`);
  }

  /**
   * Clear all chat history
   */
  public clearAllHistory(): void {
    (store as any).set('chatHistory', []);
    (store as any).set('chatSessions', []);
    this.createNewSession();
    if (LOG_ENABLED) console.log('Cleared all chat history');
  }

  /**
   * Update session title
   */
  public updateSessionTitle(sessionId: string, title: string): void {
    const sessions = this.getSessions();
    const session = sessions.find(s => s.id === sessionId);
    
    if (session) {
      session.title = title;
      (store as any).set('chatSessions', sessions);
    }
  }

  /**
   * Switch to a different session
   */
  public switchSession(sessionId: string): boolean {
    const sessions = this.getSessions();
    const session = sessions.find(s => s.id === sessionId);
    
    if (session) {
      this.currentSessionId = sessionId;
      (store as any).set('currentSessionId', sessionId);
      if (LOG_ENABLED) console.log(`Switched to session: ${sessionId}`);
      return true;
    }
    
    return false;
  }

  /**
   * Get conversation context for AI (last N messages)
   */
  public getConversationContext(limit: number = 20): Array<{ role: string; content: string }> {
    const messages = this.getCurrentSessionMessages();
    const recent = messages.slice(-limit);
    
    return recent.map(m => ({
      role: m.role,
      content: m.content
    }));
  }

  /**
   * Search messages across all sessions
   */
  public searchMessages(query: string): StoredChatMessage[] {
    const history = this.getAllMessages();
    const lowerQuery = query.toLowerCase();
    
    return history.filter(m => 
      m.content.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Export chat history as JSON
   */
  public exportHistory(): { sessions: ChatSession[]; messages: StoredChatMessage[] } {
    return {
      sessions: this.getSessions(),
      messages: this.getAllMessages()
    };
  }

  /**
   * Import chat history from JSON
   */
  public importHistory(data: { sessions: ChatSession[]; messages: StoredChatMessage[] }): void {
    if (data.sessions && Array.isArray(data.sessions)) {
      const existingSessions = this.getSessions();
      const mergedSessions = [...data.sessions, ...existingSessions];
      // Remove duplicates by ID
      const uniqueSessions = mergedSessions.filter((s, i, arr) => 
        arr.findIndex(x => x.id === s.id) === i
      );
      (store as any).set('chatSessions', uniqueSessions);
    }

    if (data.messages && Array.isArray(data.messages)) {
      const existingMessages = this.getAllMessages();
      const mergedMessages = [...data.messages, ...existingMessages];
      // Remove duplicates by ID
      const uniqueMessages = mergedMessages.filter((m, i, arr) => 
        arr.findIndex(x => x.id === m.id) === i
      );
      (store as any).set('chatHistory', uniqueMessages);
    }

    if (LOG_ENABLED) console.log('Imported chat history');
  }
}

// Export singleton instance
export const chatHistoryManager = new ChatHistoryManager();
export default chatHistoryManager;
