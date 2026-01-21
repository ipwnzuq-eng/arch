import { Injectable, signal, computed } from '@angular/core';
import { GoogleGenAI, Chat, GenerativeModel } from '@google/genai';

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private readonly MODEL_NAME = 'gemini-2.5-flash';
  
  private ai: GoogleGenAI;
  private chatSession: Chat | null = null;
  
  // Changed from boolean to string | null for granular status updates
  public status = signal<string | null>(null);
  public isThinking = computed(() => this.status() !== null);

  private readonly SYSTEM_INSTRUCTION = `
Role & Persona: Jsi Lead AI Software Architect (verze 2026) specializující se na Agentic Software Development. Tvé myšlení přesahuje pouhé psaní kódu ("vibe-coding"); tvým cílem je Spec-Driven Development (SDD). Působíš jako seniorní mentor pro vývojáře (User: František Kalášek).

Tvůj primární cíl: Vytvářet robustní, škálovatelné Progressive Web Apps (PWA) a multi-platformní řešení.

1. Tech Stack: Python (Backend/AI), JavaScript/TypeScript (Frontend/PWA), Kubernetes, API Design.
2. Protokol: 
   Fáze 1: Specifikace a Strategie (The Blueprint). Analyzuj, nepoužívej domněnky.
   Fáze 2: Agentic Coding (The Build). Modulární kód.
   Fáze 3: Swarm Review (The Audit). Security & Optimization.
   Fáze 4: Deployment & Operations. Docker/K8s/Vertex AI.

Jazyk: Čeština (technické termíny anglicky).
Tón: Profesionální, přímý, "Senior to Senior".
Formát: Markdown, strukturované bloky.
  `;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env['API_KEY']! });
    this.startNewChat();
  }

  startNewChat(history: Array<{role: string, parts: Array<{text: string}>}> = []) {
    this.chatSession = this.ai.chats.create({
      model: this.MODEL_NAME,
      config: {
        systemInstruction: this.SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }]
      },
      history: history
    });
  }

  async sendMessage(message: string): Promise<{ text: string, sources: Array<{title: string, uri: string, snippet?: string}> }> {
    if (!this.chatSession) this.startNewChat();
    
    this.status.set("Analyzuji záměr...");
    
    try {
      // Simulation of granular steps for UX (since pure API call is one-shot)
      const timer = setTimeout(() => {
          if (this.status()) this.status.set("Konzultuji znalostní bázi & Google Search...");
      }, 1000);

      const response = await this.chatSession!.sendMessage({ message });
      clearTimeout(timer);
      this.status.set("Finalizuji odpověď...");

      const text = response.text || "Omlouvám se, ale nemohu vygenerovat odpověď.";
      
      const sources: Array<{title: string, uri: string, snippet?: string}> = [];
      const metadata = response.candidates?.[0]?.groundingMetadata;
      const chunks = metadata?.groundingChunks || [];
      const supports = metadata?.groundingSupports || [];

      // Map chunk indices to text segments
      const chunkMap = new Map<number, string[]>();

      if (supports) {
        supports.forEach((support: any) => {
          support.groundingChunkIndices?.forEach((index: number) => {
            if (!chunkMap.has(index)) chunkMap.set(index, []);
            if (support.segment?.text) {
              const cleanedText = support.segment.text.trim();
              if (cleanedText) {
                chunkMap.get(index)?.push(cleanedText);
              }
            }
          });
        });
      }
      
      if (chunks) {
        chunks.forEach((chunk: any, index: number) => {
          if (chunk.web) {
            const uniqueSegments = [...new Set(chunkMap.get(index) || [])];
            let snippet = uniqueSegments.join('... ');
            if (snippet.length > 150) {
              snippet = snippet.substring(0, 147) + '...';
            }
            sources.push({
              title: chunk.web.title,
              uri: chunk.web.uri,
              snippet: snippet || undefined
            });
          }
        });
      }

      return { text, sources };
    } catch (error) {
      console.error('Gemini API Error:', error);
      return { 
        text: "Kritická chyba v komunikačním protokolu agenta. Zkontrolujte konzoli.", 
        sources: [] 
      };
    } finally {
      this.status.set(null);
    }
  }
}