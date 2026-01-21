import { Component, input, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CodeBlockComponent } from './code-block.component';
import JSZip from 'jszip';

interface MessagePart {
  type: 'text' | 'code';
  content: string;
  language?: string;
}

@Component({
  selector: 'app-chat-message',
  standalone: true,
  imports: [CommonModule, CodeBlockComponent],
  template: `
    <div class="flex flex-col gap-2 mb-6 animate-fade-in">
      <!-- Header -->
      <div class="flex items-center gap-2 select-none">
        <div [class]="isUser() ? 'bg-blue-500' : 'bg-emerald-500'" 
             class="w-8 h-8 rounded flex items-center justify-center shadow-lg">
          <i [class]="isUser() ? 'fa-solid fa-user' : 'fa-solid fa-robot'" class="text-white text-sm"></i>
        </div>
        <span class="font-mono text-xs text-slate-400 uppercase tracking-wider mr-1">
          {{ isUser() ? 'František Kalášek' : 'Agentic Architect 2026' }}
        </span>

        <!-- Agent Toolbar -->
        @if (!isUser()) {
          <div class="h-3 w-px bg-slate-700 mx-1"></div>
          
          <!-- View Toggle -->
          <button 
            (click)="isRawView.set(!isRawView())" 
            class="text-[10px] font-mono font-bold tracking-wider px-2 py-0.5 rounded transition-colors flex items-center gap-1.5 border border-transparent"
            [class]="isRawView() ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'text-slate-600 hover:text-slate-300 hover:bg-slate-800'"
            title="{{ isRawView() ? 'Switch to Formatted View' : 'View Raw Markdown Source' }}">
            <i [class]="isRawView() ? 'fa-solid fa-eye' : 'fa-solid fa-file-code'"></i>
            <span>{{ isRawView() ? 'PREVIEW' : 'RAW' }}</span>
          </button>

          <!-- Download ZIP (If multiple files) -->
          @if (codeBlockCount() > 1 && !isRawView()) {
            <button 
              (click)="downloadAsZip()" 
              class="text-[10px] font-mono font-bold tracking-wider px-2 py-0.5 rounded transition-colors flex items-center gap-1.5 border border-transparent text-slate-600 hover:text-blue-300 hover:bg-blue-500/10"
              title="Download all code as ZIP archive">
              <i class="fa-solid fa-file-zipper"></i>
              <span>ZIP PROJECT</span>
            </button>
          }
        }
      </div>

      <!-- Content Bubble -->
      <div [class]="isUser() 
            ? 'bg-slate-800 border-l-2 border-blue-500' 
            : 'bg-slate-900 border-l-2 border-emerald-500'"
           class="p-4 rounded-r-lg rounded-bl-lg shadow-md text-sm leading-relaxed max-w-full overflow-x-auto relative">
        
        @if (isUser()) {
          <div class="whitespace-pre-wrap font-mono text-slate-300">{{ message() }}</div>
        } @else {
          <!-- Agent Content -->
          @if (isRawView()) {
             <!-- Raw Source View -->
             <div class="whitespace-pre-wrap font-mono text-xs text-slate-400 leading-relaxed select-text opacity-90">{{ message() }}</div>
          } @else {
             <!-- Parsed/Rich View -->
             @for (part of parts(); track $index) {
                @if (part.type === 'code') {
                  <app-code-block 
                    [code]="part.content" 
                    [language]="part.language || ''"
                    [startExpanded]="codeBlockCount() === 1"
                  ></app-code-block>
                } @else {
                  <div class="whitespace-pre-wrap font-mono text-slate-300">
                    @for (line of parseLines(part.content); track $index) {
                      <div [class]="getLineClass(line)">{{ cleanLine(line) }}</div>
                    }
                  </div>
                }
             }

             <!-- Sources (Search Grounding) -->
             @if (sources().length > 0) {
              <div class="mt-4 pt-3 border-t border-slate-700">
                <div class="text-xs text-slate-500 mb-2 font-bold flex items-center gap-1">
                  <i class="fa-brands fa-google"></i> GROUNDING SOURCES
                </div>
                <div class="flex flex-wrap gap-2">
                  @for (source of sources(); track $index) {
                    <a [href]="source.uri" target="_blank" 
                       class="flex items-center gap-1 bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded border border-slate-700 text-xs text-blue-400 transition-colors">
                      <i class="fa-solid fa-link text-[10px]"></i>
                      {{ source.title }}
                    </a>
                  }
                </div>
              </div>
            }
          }
        }
      </div>
    </div>
  `,
  styles: [`
    .animate-fade-in { animation: fadeIn 0.3s ease-out; }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class ChatMessageComponent {
  message = input.required<string>();
  isUser = input.required<boolean>();
  sources = input<Array<{title: string, uri: string}>>([]);
  
  // State for raw source view
  isRawView = signal(false);

  // Parse message into text and code blocks
  parts = computed(() => {
    const text = this.message();
    // Regex to capture ```lang content ``` blocks
    // \s* allows for optional newline or space after lang identifier
    const regex = /```(\w*)\s*([\s\S]*?)```/g;
    const parts: MessagePart[] = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      // Push preceding text if exists
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          content: text.substring(lastIndex, match.index)
        });
      }

      // Push code block
      parts.push({
        type: 'code',
        language: match[1] || 'plaintext',
        content: match[2].trim() // Remove extra whitespace around the code
      });

      lastIndex = regex.lastIndex;
    }

    // Push remaining text
    if (lastIndex < text.length) {
      parts.push({
        type: 'text',
        content: text.substring(lastIndex)
      });
    }
    
    return parts;
  });

  // Count code blocks to determine auto-expand logic
  codeBlockCount = computed(() => this.parts().filter(p => p.type === 'code').length);

  // Existing helper for text formatting (headers, lists)
  parseLines(text: string): string[] {
    // Split by newline but keep empty lines to preserve spacing
    return text.split('\n');
  }

  getLineClass(line: string): string {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) return 'text-xl font-bold text-white mb-2 mt-4';
    if (trimmed.startsWith('## ')) return 'text-lg font-bold text-emerald-400 mb-2 mt-4';
    if (trimmed.startsWith('### ')) return 'text-md font-bold text-blue-400 mb-1 mt-2';
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) return 'pl-4 text-slate-300';
    if (trimmed.match(/^\d+\./)) return 'pl-4 text-slate-300';
    return 'text-slate-300 min-h-[1.2em]'; // min-h ensures empty lines take up space
  }

  cleanLine(line: string): string {
    return line;
  }

  private detectFilename(code: string, lang: string): string | null {
    const lines = code.split('\n').slice(0, 5);
    for (const line of lines) {
       // --- START OF FILE ... ---
       const startMatch = line.match(/---\s*START OF FILE\s+([\w\-\.\/]+)\s*---/i);
       if (startMatch) return startMatch[1].trim();

       // // filename: ... or // path/to/file.ext
       const fileMatch = line.match(/(?:\/\/|#|<!--|@)\s*(?:filename:|file:)?\s*([a-zA-Z0-9_\-\/]+\.[a-zA-Z0-9]+)\s*(?:-->)?$/i);
       if (fileMatch) return fileMatch[1].trim();
    }
    return null;
  }

  private getExtension(lang?: string): string {
     const map: Record<string, string> = {
        'javascript': 'js', 'js': 'js',
        'typescript': 'ts', 'ts': 'ts',
        'python': 'py', 'py': 'py',
        'html': 'html', 'css': 'css', 'json': 'json',
        'markdown': 'md', 'md': 'md', 'yaml': 'yaml', 'xml': 'xml', 'sh': 'sh'
    };
    return map[lang?.toLowerCase() || ''] || lang || 'txt';
  }

  async downloadAsZip() {
    const zip = new JSZip();
    const codeParts = this.parts().filter(p => p.type === 'code');
    const usedNames = new Set<string>();

    codeParts.forEach((part, index) => {
       let filename = this.detectFilename(part.content, part.language || '');
       if (!filename) {
         filename = `file_${index + 1}.${this.getExtension(part.language)}`;
       }
       
       // Handle duplicates
       let finalName = filename;
       let counter = 1;
       while (usedNames.has(finalName)) {
         const dotIndex = filename.lastIndexOf('.');
         if (dotIndex !== -1) {
             finalName = `${filename.substring(0, dotIndex)}_${counter}${filename.substring(dotIndex)}`;
         } else {
             finalName = `${filename}_${counter}`;
         }
         counter++;
       }
       usedNames.add(finalName);

       zip.file(finalName, part.content);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(content);
    const a = document.createElement('a');
    a.href = url;
    a.download = `agent_blueprint_${new Date().toISOString().slice(0,10)}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }
}