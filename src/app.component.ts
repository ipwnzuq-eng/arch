import { Component, inject, signal, viewChild, ElementRef, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GeminiService } from './services/gemini.service';
import { ChatMessageComponent } from './components/chat-message.component';
import { PhaseIndicatorComponent } from './components/phase-indicator.component';
import { CommandPaletteComponent, Command } from './components/command-palette.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, ChatMessageComponent, PhaseIndicatorComponent, CommandPaletteComponent, FormsModule],
  templateUrl: './app.component.html',
})
export class AppComponent {
  private geminiService = inject(GeminiService);
  
  private readonly STORAGE_KEY = 'agentic_architect_session_v1';
  private readonly INITIAL_MESSAGE = {
    text: "Vítej, Františku. Jsem připraven. \nIniciuji protokol SDD (Spec-Driven Development). \nJaký je cíl dnešní mise?",
    isUser: false,
    sources: [] as any[]
  };

  // References
  chatInput = viewChild<ElementRef<HTMLInputElement>>('chatInput');

  // State
  messages = signal<Array<{text: string, isUser: boolean, sources?: Array<any>}>>([
    this.INITIAL_MESSAGE
  ]);
  
  userInput = signal<string>('');
  isThinking = this.geminiService.isThinking;
  currentPhase = signal<number>(1);
  isCommandPaletteOpen = signal(false);

  // Web Speech API for TTS
  private synthesis = window.speechSynthesis;

  // Commands definition
  commands: Command[] = [
    {
      id: 'phase-blueprint',
      label: 'Switch to Phase 1: Blueprint',
      category: 'Workflow',
      icon: 'fa-solid fa-compass-drafting',
      action: () => this.currentPhase.set(1)
    },
    {
      id: 'phase-build',
      label: 'Switch to Phase 2: Build',
      category: 'Workflow',
      icon: 'fa-solid fa-code',
      action: () => this.currentPhase.set(2)
    },
    {
      id: 'phase-audit',
      label: 'Switch to Phase 3: Audit',
      category: 'Workflow',
      icon: 'fa-solid fa-shield-halved',
      action: () => this.currentPhase.set(3)
    },
    {
      id: 'phase-ops',
      label: 'Switch to Phase 4: Ops',
      category: 'Workflow',
      icon: 'fa-solid fa-rocket',
      action: () => this.currentPhase.set(4)
    },
    {
      id: 'gen-spec',
      label: 'Generate Specification (Template)',
      category: 'Agent Actions',
      icon: 'fa-solid fa-file-pen',
      action: () => this.prefillInput('Vytvoř detailní technickou specifikaci pro: ')
    },
    {
      id: 'gen-code',
      label: 'Generate Boilerplate Code',
      category: 'Agent Actions',
      icon: 'fa-brands fa-python',
      action: () => this.prefillInput('Vygeneruj Python boilerplate kód pro: ')
    },
    {
      id: 'copy-code',
      label: 'Copy Last Code Snippet',
      category: 'Agent Actions',
      icon: 'fa-regular fa-copy',
      action: () => this.copyLastCodeSnippet()
    },
    {
      id: 'audit-sec',
      label: 'Run Security Audit (OWASP)',
      category: 'Agent Actions',
      icon: 'fa-solid fa-user-shield',
      action: () => this.sendMessage('Proveď bezpečnostní audit aktuálního řešení se zaměřením na OWASP Top 10.')
    },
    {
      id: 'deploy-k8s',
      label: 'Generate K8s Manifests',
      category: 'Agent Actions',
      icon: 'fa-solid fa-server',
      action: () => this.prefillInput('Vytvoř Kubernetes deployment manifesty pro: ')
    },
    {
      id: 'clear-chat',
      label: 'Clear Session History',
      category: 'System',
      icon: 'fa-solid fa-trash',
      action: () => {
        this.messages.set([this.INITIAL_MESSAGE]);
        this.geminiService.startNewChat(); // Reset LLM context
      }
    }
  ];

  constructor() {
    // 1. Load from localStorage
    const savedSession = localStorage.getItem(this.STORAGE_KEY);
    if (savedSession) {
      try {
        const parsed = JSON.parse(savedSession);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.messages.set(parsed);
          
          // 2. Restore LLM Context
          const history = parsed.map(m => ({
            role: m.isUser ? 'user' : 'model',
            parts: [{ text: m.text }]
          }));
          
          // Note: If history starts with model, we might need to be careful, but Gemini often tolerates it
          // or we could slice it if it fails. For now, sending full history.
          this.geminiService.startNewChat(history);
        }
      } catch (err) {
        console.error('Failed to load session:', err);
      }
    }

    // 3. Setup Auto-save
    effect(() => {
      const msgs = this.messages();
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(msgs));
    });

    // Keyboard shortcut for Command Palette
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        this.isCommandPaletteOpen.update(v => !v);
      }
    });
  }

  async sendMessage(textOverride?: string) {
    const text = textOverride || this.userInput().trim();
    if (!text || this.isThinking()) return;

    // Add User Message
    this.messages.update(prev => [...prev, { text, isUser: true }]);
    
    // Clear input if it was used
    if (!textOverride) {
      this.userInput.set('');
    }

    // Phase detection (auto-switching)
    this.detectPhase(text);

    // Call Gemini
    const response = await this.geminiService.sendMessage(text);

    // Add Agent Message
    this.messages.update(prev => [...prev, { 
      text: response.text, 
      isUser: false,
      sources: response.sources
    }]);
  }

  detectPhase(text: string) {
    const t = text.toLowerCase();
    if (t.includes('spec') || t.includes('navrh') || t.includes('strateg')) this.currentPhase.set(1);
    else if (t.includes('kód') || t.includes('code') || t.includes('implement')) this.currentPhase.set(2);
    else if (t.includes('audit') || t.includes('test') || t.includes('security')) this.currentPhase.set(3);
    else if (t.includes('nasadit') || t.includes('deploy') || t.includes('cloud')) this.currentPhase.set(4);
  }

  prefillInput(text: string) {
    this.userInput.set(text);
    // Focus the input after a short delay to allow UI update
    setTimeout(() => {
      this.chatInput()?.nativeElement.focus();
    }, 50);
  }

  speak(text: string) {
    if (this.synthesis.speaking) {
      this.synthesis.cancel();
      return;
    }
    
    // Cleanup markdown for speech
    const cleanText = text.replace(/[#*`]/g, '');
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'cs-CZ'; 
    utterance.rate = 1.1; 
    utterance.pitch = 0.9; 
    this.synthesis.speak(utterance);
  }

  async copyLastCodeSnippet() {
    const msgs = this.messages();
    // Search backwards through all messages to find the most recent message with code.
    // We do NOT check !msg.isUser, because we might want to copy user code too if it's the latest.
    for (let i = msgs.length - 1; i >= 0; i--) {
      const msg = msgs[i];
      // Find the FIRST code block in the message.
      const match = /```(\w*)\s*([\s\S]*?)```/.exec(msg.text);
      
      if (match) {
        try {
          await navigator.clipboard.writeText(match[2].trim());
        } catch (err) {
          console.error('Failed to copy code snippet:', err);
        }
        return; // Stop after finding the snippet
      }
    }
  }
}