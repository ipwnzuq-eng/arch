import { Component, input, output, computed, signal, effect, ElementRef, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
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
  imports: [CommonModule, FormsModule, CodeBlockComponent],
  template: `
    <div class="flex flex-col gap-2 mb-6 animate-fade-in group/message relative">
      
      <!-- Header -->
      <div class="flex items-center justify-between select-none px-1">
        <div class="flex items-center gap-2">
            <div [class]="isUser() ? 'bg-gradient-to-br from-blue-500 to-blue-600' : 'bg-gradient-to-br from-emerald-500 to-emerald-600'" 
                class="w-6 h-6 rounded flex items-center justify-center shadow-lg ring-1 ring-white/10">
            <i [class]="isUser() ? 'fa-solid fa-user' : 'fa-solid fa-robot'" class="text-white text-[10px]"></i>
            </div>
            <span class="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-bold">
            {{ isUser() ? 'František Kalášek' : 'Agentic Architect' }}
            </span>
        </div>

        <!-- Action Menu (Visible on Hover or when Editing) -->
        <div class="flex items-center gap-1 opacity-0 group-hover/message:opacity-100 transition-opacity duration-200"
             [class.opacity-100]="isEditing()">
            
            @if (!isEditing()) {
                <button (click)="startEditing()" class="p-1.5 text-slate-500 hover:text-blue-400 transition-colors rounded hover:bg-white/5" title="Edit Message">
                    <i class="fa-solid fa-pen text-xs"></i>
                </button>
                <button (click)="delete.emit()" class="p-1.5 text-slate-500 hover:text-red-400 transition-colors rounded hover:bg-white/5" title="Delete Message">
                    <i class="fa-solid fa-trash text-xs"></i>
                </button>
                @if (!isUser()) {
                     <button (click)="regenerate.emit()" class="p-1.5 text-slate-500 hover:text-emerald-400 transition-colors rounded hover:bg-white/5" title="Regenerate from here">
                        <i class="fa-solid fa-rotate text-xs"></i>
                    </button>
                    <!-- Raw View Toggle -->
                     <button (click)="isRawView.set(!isRawView())" class="p-1.5 text-slate-500 hover:text-slate-300 transition-colors rounded hover:bg-white/5" title="Toggle Raw View">
                        <i class="fa-solid fa-code text-xs"></i>
                    </button>
                }
            } @else {
                <button (click)="saveEdit()" class="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded text-xs font-mono hover:bg-emerald-500/30">SAVE</button>
                <button (click)="cancelEdit()" class="px-2 py-0.5 text-slate-400 hover:text-slate-200 text-xs font-mono">CANCEL</button>
            }
        </div>
      </div>

      <!-- Content Bubble -->
      <div [class]="bubbleClasses()"
           class="p-4 rounded-xl shadow-md text-sm leading-relaxed max-w-full overflow-x-auto relative backdrop-blur-sm transition-colors duration-300 border">
        
        @if (isEditing()) {
            <textarea 
                #editTextarea
                [(ngModel)]="editContent" 
                class="w-full bg-slate-950/50 text-slate-200 font-mono text-sm p-3 rounded border border-slate-700 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none resize-y min-h-[100px]"
                (keydown.control.enter)="saveEdit()"
                (keydown.escape)="cancelEdit()"
            ></textarea>
            <div class="text-[10px] text-slate-500 font-mono mt-1 text-right">Ctrl+Enter to Save, Esc to Cancel</div>
        } @else {
            @if (isUser()) {
                <div class="whitespace-pre-wrap font-mono text-slate-200">{{ message() }}</div>
            } @else {
                <!-- Agent Content -->
                @if (isRawView()) {
                    <div class="whitespace-pre-wrap font-mono text-xs text-slate-400 leading-relaxed select-text opacity-90">{{ message() }}</div>
                } @else {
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

                    <!-- Sources -->
                    @if (sources().length > 0) {
                        <div class="mt-6 pt-4 border-t border-white/5">
                            <div class="text-[10px] uppercase tracking-widest text-slate-500 mb-3 font-bold flex items-center gap-1.5">
                                <i class="fa-brands fa-google text-slate-400"></i> Grounding Sources
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                @for (source of sources(); track $index) {
                                    <a [href]="source.uri" target="_blank" 
                                    class="group block bg-black/20 hover:bg-black/40 p-3 rounded border border-white/5 hover:border-white/10 transition-all duration-200 text-left">
                                        <div class="flex items-center gap-2 mb-1">
                                            <i class="fa-solid fa-link text-[10px] text-blue-400/70 group-hover:text-blue-400"></i>
                                            <div class="text-xs font-bold text-blue-400 group-hover:text-blue-300 truncate font-mono">
                                                {{ source.title }}
                                            </div>
                                        </div>
                                        @if (source.snippet) {
                                            <div class="text-[10px] text-slate-500 group-hover:text-slate-400 leading-tight line-clamp-2 pl-4 border-l border-slate-700">
                                                {{ source.snippet }}
                                            </div>
                                        }
                                    </a>
                                }
                            </div>
                        </div>
                    }

                    <!-- ZIP Button -->
                    @if (codeBlockCount() > 1) {
                         <div class="mt-4 flex justify-end">
                            <button (click)="downloadAsZip()" class="text-[10px] font-mono font-bold tracking-wider px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors border border-slate-700">
                                <i class="fa-solid fa-file-zipper mr-2"></i>DOWNLOAD ALL AS ZIP
                            </button>
                         </div>
                    }
                }
            }
        }
      </div>
    </div>
  `,
  styles: [`
    .animate-fade-in { animation: fadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1); }
    @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
  `]
})
export class ChatMessageComponent {
  message = input.required<string>();
  isUser = input.required<boolean>();
  sources = input<Array<{title: string, uri: string, snippet?: string}>>([]);
  
  // Outputs for parent
  delete = output<void>();
  update = output<string>();
  regenerate = output<void>(); // Used mainly for Agent messages if we want to re-roll
  
  isRawView = signal(false);
  isEditing = signal(false);
  editContent = '';

  textarea = viewChild<ElementRef>('editTextarea');

  bubbleClasses = computed(() => {
      if (this.isUser()) {
          return 'bg-slate-800/80 border-slate-700 rounded-br-none';
      }
      return 'bg-slate-900/90 border-slate-800 rounded-bl-none shadow-xl';
  });

  startEditing() {
      this.editContent = this.message();
      this.isEditing.set(true);
      setTimeout(() => this.textarea()?.nativeElement.focus(), 50);
  }

  cancelEdit() {
      this.isEditing.set(false);
  }

  saveEdit() {
      if (this.editContent.trim() !== this.message()) {
          this.update.emit(this.editContent);
      }
      this.isEditing.set(false);
  }

  // --- Parsing Logic ---
  parts = computed(() => {
    const text = this.message();
    const regex = /```(\w*)\s*([\s\S]*?)```/g;
    const parts: MessagePart[] = [];
    let lastIndex = 0;
    let match;

    while ((match = regex.exec(text)) !== null) {
      if (match.index > lastIndex) {
        parts.push({ type: 'text', content: text.substring(lastIndex, match.index) });
      }
      parts.push({ type: 'code', language: match[1] || 'plaintext', content: match[2].trim() });
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < text.length) {
      parts.push({ type: 'text', content: text.substring(lastIndex) });
    }
    return parts;
  });

  codeBlockCount = computed(() => this.parts().filter(p => p.type === 'code').length);

  parseLines(text: string): string[] { return text.split('\n'); }

  getLineClass(line: string): string {
    const trimmed = line.trim();
    if (trimmed.startsWith('# ')) return 'text-xl font-bold text-white mb-2 mt-4 tracking-tight';
    if (trimmed.startsWith('## ')) return 'text-lg font-bold text-emerald-400 mb-2 mt-4 tracking-tight';
    if (trimmed.startsWith('### ')) return 'text-md font-bold text-blue-400 mb-1 mt-2';
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) return 'pl-4 text-slate-300 relative before:content-["•"] before:absolute before:left-0 before:text-slate-500';
    if (trimmed.match(/^\d+\./)) return 'pl-4 text-slate-300';
    return 'text-slate-300 min-h-[1.2em]'; 
  }

  cleanLine(line: string): string { return line; }

  // --- ZIP Logic ---
  private detectFilename(code: string, lang: string): string | null {
    const lines = code.split('\n').slice(0, 5);
    for (const line of lines) {
       const startMatch = line.match(/---\s*START OF FILE\s+([\w\-\.\/]+)\s*---/i);
       if (startMatch) return startMatch[1].trim();
       const fileMatch = line.match(/(?:\/\/|#|<!--|@)\s*(?:filename:|file:)?\s*([a-zA-Z0-9_\-\/]+\.[a-zA-Z0-9]+)\s*(?:-->)?$/i);
       if (fileMatch) return fileMatch[1].trim();
    }
    return null;
  }

  private getExtension(lang?: string): string {
     const map: Record<string, string> = { 'javascript': 'js', 'typescript': 'ts', 'python': 'py', 'html': 'html', 'css': 'css', 'json': 'json', 'markdown': 'md' };
    return map[lang?.toLowerCase() || ''] || lang || 'txt';
  }

  async downloadAsZip() {
    const zip = new JSZip();
    const codeParts = this.parts().filter(p => p.type === 'code');
    const usedNames = new Set<string>();

    codeParts.forEach((part, index) => {
       let filename = this.detectFilename(part.content, part.language || '');
       if (!filename) filename = `file_${index + 1}.${this.getExtension(part.language)}`;
       
       let finalName = filename;
       let counter = 1;
       while (usedNames.has(finalName)) {
         const dotIndex = filename.lastIndexOf('.');
         if (dotIndex !== -1) finalName = `${filename.substring(0, dotIndex)}_${counter}${filename.substring(dotIndex)}`;
         else finalName = `${filename}_${counter}`;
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