import { Component, inject, signal, viewChild, ElementRef, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GeminiService } from './services/gemini.service';
import { DbService, ChatSession } from './services/db.service';
import { ChatMessageComponent } from './components/chat-message.component';
import { PhaseIndicatorComponent } from './components/phase-indicator.component';
import { CommandPaletteComponent, Command } from './components/command-palette.component';
import { SidebarComponent } from './components/sidebar.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ChatMessageComponent, PhaseIndicatorComponent, CommandPaletteComponent, SidebarComponent, FormsModule],
  templateUrl: './app.component.html',
})
export class AppComponent {
  private geminiService = inject(GeminiService);
  private dbService = inject(DbService);
  
  private readonly INITIAL_MESSAGE = {
    text: "Vítej, Františku. Jsem připraven. \nIniciuji protokol SDD (Spec-Driven Development). \nJaký je cíl dnešní mise?",
    isUser: false,
    sources: [] as any[]
  };

  // References
  chatInput = viewChild<ElementRef<HTMLInputElement>>('chatInput');
  fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  // State
  messages = signal<Array<{text: string, isUser: boolean, sources?: Array<any>}>>([this.INITIAL_MESSAGE]);
  userInput = signal<string>('');
  
  // Session State
  sessions = signal<ChatSession[]>([]);
  currentSessionId = signal<string | null>(null);
  currentSessionTitle = signal<string>('New Architecture');
  
  // UI State
  statusMessage = this.geminiService.status;
  isThinking = this.geminiService.isThinking;
  currentPhase = signal<number>(1);
  isCommandPaletteOpen = signal(false);
  isSidebarOpen = signal(false);

  private synthesis = window.speechSynthesis;

  // Commands
  commands: Command[] = [
    { id: 'new-chat', label: 'New Architecture (Session)', category: 'System', icon: 'fa-solid fa-plus', action: () => this.createNewSession() },
    { id: 'projects', label: 'Open Project Sidebar', category: 'System', icon: 'fa-solid fa-bars', action: () => this.isSidebarOpen.set(true) },
    { id: 'phase-blueprint', label: 'Phase 1: Blueprint', category: 'Workflow', icon: 'fa-solid fa-compass-drafting', action: () => this.currentPhase.set(1) },
    { id: 'phase-build', label: 'Phase 2: Build', category: 'Workflow', icon: 'fa-solid fa-code', action: () => this.currentPhase.set(2) },
    { id: 'phase-audit', label: 'Phase 3: Audit', category: 'Workflow', icon: 'fa-solid fa-shield-halved', action: () => this.currentPhase.set(3) },
    { id: 'phase-ops', label: 'Phase 4: Ops', category: 'Workflow', icon: 'fa-solid fa-rocket', action: () => this.currentPhase.set(4) },
    { id: 'gen-spec', label: 'Generate Spec Template', category: 'Agent Actions', icon: 'fa-solid fa-file-pen', action: () => this.prefillInput('Vytvoř detailní technickou specifikaci pro: ') },
    { id: 'gen-code', label: 'Generate Boilerplate', category: 'Agent Actions', icon: 'fa-brands fa-python', action: () => this.prefillInput('Vygeneruj Python boilerplate kód pro: ') },
    { id: 'audit-sec', label: 'Security Audit (OWASP)', category: 'Agent Actions', icon: 'fa-solid fa-user-shield', action: () => this.sendMessage('Proveď bezpečnostní audit aktuálního řešení se zaměřením na OWASP Top 10.') },
    { id: 'export-session', label: 'Export Session (JSON)', category: 'System', icon: 'fa-solid fa-file-export', action: () => this.exportSession() },
  ];

  constructor() {
    this.refreshSessionList();
    this.createNewSession(); // Start with a fresh session by default (or load last one if desired, but fresh is cleaner)

    // Keyboard shortcut for Command Palette
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        this.isCommandPaletteOpen.update(v => !v);
      }
    });
  }

  // --- Session Management ---

  async refreshSessionList() {
    try {
      const list = await this.dbService.getAllSessions();
      this.sessions.set(list);
    } catch (e) {
      console.error('Failed to load sessions', e);
    }
  }

  createNewSession() {
    this.currentSessionId.set(crypto.randomUUID());
    this.currentSessionTitle.set('New Architecture');
    this.messages.set([this.INITIAL_MESSAGE]);
    this.geminiService.startNewChat();
    this.saveCurrentSession(); // Save immediately to create the record
    this.isSidebarOpen.set(false);
  }

  async loadSession(session: ChatSession) {
    this.currentSessionId.set(session.id);
    this.currentSessionTitle.set(session.title);
    this.messages.set(session.messages || []);
    
    // Restore Gemini Context
    this.restoreHistoryToGemini(session.messages || []);
    this.isSidebarOpen.set(false);
  }

  async deleteSession(id: string) {
    if (confirm('Are you sure you want to delete this architecture?')) {
      await this.dbService.deleteSession(id);
      await this.refreshSessionList();
      if (this.currentSessionId() === id) {
        this.createNewSession();
      }
    }
  }

  async saveCurrentSession() {
    const msgs = this.messages();
    const id = this.currentSessionId();
    if (!id || msgs.length === 0) return;

    // Generate a title based on the first user message if it's currently generic
    let title = this.currentSessionTitle();
    if (title === 'New Architecture' && msgs.length > 1) {
      const firstUserMsg = msgs.find(m => m.isUser);
      if (firstUserMsg) {
        title = firstUserMsg.text.slice(0, 30) + (firstUserMsg.text.length > 30 ? '...' : '');
        this.currentSessionTitle.set(title);
      }
    }

    // Generate preview
    const lastMsg = msgs[msgs.length - 1];
    const preview = lastMsg ? lastMsg.text.slice(0, 100) : '';

    const session: ChatSession = {
      id: id,
      title: title,
      created: Date.now(), // ideally keep original created date, but for now update is ok
      lastModified: Date.now(),
      messages: msgs,
      previewSnippet: preview
    };

    await this.dbService.saveSession(session);
    await this.refreshSessionList();
  }

  // --- Chat Logic ---

  async sendMessage(textOverride?: string) {
    const text = textOverride || this.userInput().trim();
    if (!text || this.isThinking()) return;

    this.messages.update(prev => [...prev, { text, isUser: true }]);
    if (!textOverride) this.userInput.set('');
    
    this.detectPhase(text);
    await this.processResponse(text);
    this.saveCurrentSession(); // Auto-save after exchange
  }

  async regenerateFrom(index: number) {
      if (this.isThinking()) return;
      if (index === 0) return; 
      
      const currentMsgs = this.messages();
      const prevMsg = currentMsgs[index - 1];
      if (!prevMsg.isUser) return; 

      this.messages.update(msgs => msgs.slice(0, index));
      
      const newHistory = this.messages().slice(0, index - 1);
      this.restoreHistoryToGemini(newHistory);

      await this.processResponse(prevMsg.text);
      this.saveCurrentSession();
  }

  private async processResponse(prompt: string) {
    const response = await this.geminiService.sendMessage(prompt);
    this.messages.update(prev => [...prev, { 
      text: response.text, 
      isUser: false,
      sources: response.sources
    }]);
  }

  deleteMessage(index: number) {
      this.messages.update(msgs => msgs.filter((_, i) => i !== index));
      this.restoreHistoryToGemini(this.messages());
      this.saveCurrentSession();
  }

  updateMessage(index: number, newText: string) {
      this.messages.update(msgs => {
          const newMsgs = [...msgs];
          newMsgs[index] = { ...newMsgs[index], text: newText };
          return newMsgs;
      });
      this.restoreHistoryToGemini(this.messages());
      this.saveCurrentSession();
  }

  // --- Helpers ---

  detectPhase(text: string) {
    const t = text.toLowerCase();
    if (t.includes('spec') || t.includes('navrh')) this.currentPhase.set(1);
    else if (t.includes('kód') || t.includes('code')) this.currentPhase.set(2);
    else if (t.includes('audit') || t.includes('test')) this.currentPhase.set(3);
    else if (t.includes('deploy') || t.includes('cloud')) this.currentPhase.set(4);
  }

  prefillInput(text: string) {
    this.userInput.set(text);
    setTimeout(() => this.chatInput()?.nativeElement.focus(), 50);
  }

  speak(text: string) {
    if (this.synthesis.speaking) {
      this.synthesis.cancel();
      return;
    }
    const cleanText = text.replace(/[#*`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'cs-CZ'; 
    utterance.rate = 1.1; 
    this.synthesis.speak(utterance);
  }

  exportSession() {
    const data = JSON.stringify(this.messages(), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agentic_session_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files?.length) {
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const parsed = JSON.parse(e.target?.result as string);
          if (Array.isArray(parsed)) {
            // Import logic: create a new session from this file
            this.createNewSession();
            this.currentSessionTitle.set(`Imported: ${file.name}`);
            this.messages.set(parsed);
            this.restoreHistoryToGemini(parsed);
            this.saveCurrentSession();
          }
        } catch (err) { console.error('Failed to parse session', err); }
      };
      reader.readAsText(file);
    }
  }

  private restoreHistoryToGemini(messages: any[]) {
      let apiHistory = messages.map(m => ({
        role: m.isUser ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));

      const firstUserIndex = apiHistory.findIndex(m => m.role === 'user');
      if (firstUserIndex > -1) {
          apiHistory = apiHistory.slice(firstUserIndex);
      } else {
          apiHistory = [];
      }
      this.geminiService.startNewChat(apiHistory);
  }
}