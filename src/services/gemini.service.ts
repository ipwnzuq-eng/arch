import { Injectable, signal } from '@angular/core';
import { GoogleGenAI, Chat, GenerativeModel } from '@google/genai';

@Injectable({
  providedIn: 'root'
})
export class GeminiService {
  private readonly MODEL_NAME = 'gemini-2.5-flash';
  // Note: Using browser TTS as a robust fallback since audio-output API specificities 
  // for 'gemini-2.5-flash-preview-tts' are not fully documented in the provided context for this environment.
  
  private ai: GoogleGenAI;
  private chatSession: Chat | null = null;
  
  public isThinking = signal<boolean>(false);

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
    // Initialize AI with API Key from environment
    this.ai = new GoogleGenAI({ apiKey: process.env['API_KEY']! });
    this.startNewChat();
  }

  startNewChat(history: Array<{role: string, parts: Array<{text: string}>}> = []) {
    this.chatSession = this.ai.chats.create({
      model: this.MODEL_NAME,
      config: {
        systemInstruction: this.SYSTEM_INSTRUCTION,
        tools: [{ googleSearch: {} }] // Enable Google Search Grounding
      },
      history: history
    });
  }

  async sendMessage(message: string): Promise<{ text: string, sources: Array<{title: string, uri: string}> }> {
    if (!this.chatSession) this.startNewChat();
    
    this.isThinking.set(true);
    try {
      const response = await this.chatSession!.sendMessage({ message });
      const text = response.text || "Omlouvám se, ale nemohu vygenerovat odpověď.";
      
      // Extract grounding metadata if available
      const sources: Array<{title: string, uri: string}> = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      
      if (chunks) {
        chunks.forEach((chunk: any) => {
          if (chunk.web) {
            sources.push({
              title: chunk.web.title,
              uri: chunk.web.uri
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
      this.isThinking.set(false);
    }
  }
}