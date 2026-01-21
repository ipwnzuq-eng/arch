import { Component, input, signal, viewChild, ElementRef, effect, computed, inject, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';

declare var hljs: any;

@Component({
  selector: 'app-code-block',
  standalone: true,
  imports: [CommonModule],
  host: {
    '(document:keydown.escape)': 'onEscape()'
  },
  template: `
    <div [class]="containerClasses()">
      <!-- Header -->
      <div 
        (click)="toggleExpanded()"
        class="flex-none flex items-center justify-between px-4 py-2 bg-[#1e2227] border-b border-[#000000]/40 cursor-pointer select-none transition-colors hover:bg-[#252930] h-10"
        title="{{ isExpanded() ? 'Collapse' : 'Expand' }} code block">
        
        <div class="flex items-center gap-4">
            <!-- Window Controls (macOS Traffic Lights) -->
            <div class="flex gap-1.5 group/lights items-center mr-2">
                <!-- Close (Red) -->
                <div (click)="$event.stopPropagation(); collapse()" 
                     class="w-3 h-3 rounded-full bg-[#ff5f56] border-[0.5px] border-[#e0443e] flex items-center justify-center cursor-pointer shadow-sm transition-transform active:scale-95"
                     title="Close">
                   <i class="fa-solid fa-xmark text-[6px] text-[#4d0000] opacity-0 group-hover/lights:opacity-100 transition-opacity font-bold"></i>
                </div>
                <!-- Minimize (Yellow) -->
                <div (click)="$event.stopPropagation(); toggleExpanded()"
                     class="w-3 h-3 rounded-full bg-[#ffbd2e] border-[0.5px] border-[#dea123] flex items-center justify-center cursor-pointer shadow-sm transition-transform active:scale-95"
                     [title]="isExpanded() ? 'Minimize' : 'Restore'">
                   <i class="fa-solid fa-minus text-[6px] text-[#4d2d00] opacity-0 group-hover/lights:opacity-100 transition-opacity font-bold"></i>
                </div>
                <!-- Maximize (Green) -->
                <div (click)="$event.stopPropagation(); toggleFullscreen()"
                     class="w-3 h-3 rounded-full bg-[#27c93f] border-[0.5px] border-[#1aab29] flex items-center justify-center cursor-pointer shadow-sm transition-transform active:scale-95"
                     [title]="isFullscreen() ? 'Exit Fullscreen' : 'Enter Fullscreen'">
                   <i [class]="isFullscreen() ? 'fa-solid fa-compress' : 'fa-solid fa-expand'" 
                      class="text-[6px] text-[#003300] opacity-0 group-hover/lights:opacity-100 transition-opacity font-bold"></i>
                </div>
            </div>

            <!-- Context Info -->
            <div class="flex items-center gap-2 text-slate-500 border-l border-white/5 pl-4">
                <i class="fa-solid fa-terminal text-[10px] opacity-70"></i>
                <span class="text-xs font-mono font-medium tracking-tight text-slate-400">{{ displayLanguage() }}</span>
                @if (detectedFilename()) {
                  <span class="text-xs font-mono text-emerald-500/90 ml-2 flex items-center gap-1.5">
                    <i class="fa-regular fa-file text-[10px]"></i>
                    {{ detectedFilename() }}
                  </span>
                }
            </div>
        </div>

        <!-- Action Buttons -->
        <div class="flex items-center gap-1 opacity-60 hover:opacity-100 transition-opacity">
            
            <!-- Preview Toggle -->
            @if (canPreview()) {
               @if (isPreviewMode()) {
                 <button 
                  (click)="$event.stopPropagation(); refreshPreview()" 
                  class="w-6 h-6 flex items-center justify-center rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                  title="Refresh Preview">
                  <i class="fa-solid fa-rotate-right text-[10px]"></i>
                </button>
               }

               <button 
                (click)="$event.stopPropagation(); togglePreview()" 
                class="flex items-center gap-1.5 text-[10px] font-mono font-bold py-1 px-2 rounded transition-all"
                [class]="isPreviewMode() 
                  ? 'bg-purple-500/20 text-purple-300' 
                  : 'hover:bg-emerald-500/10 hover:text-emerald-300 text-slate-400'"
                title="Toggle UI Preview (GUI)">
                <i [class]="isPreviewMode() ? 'fa-solid fa-code' : 'fa-solid fa-play'"></i>
                <span class="hidden sm:inline">{{ isPreviewMode() ? 'CODE' : 'PREVIEW' }}</span>
              </button>
            }

            <!-- Download -->
            <button 
                (click)="$event.stopPropagation(); downloadCode()" 
                class="w-6 h-6 flex items-center justify-center rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
                title="Download as file">
                <i class="fa-solid fa-download text-[10px]"></i>
            </button>

            <!-- Fullscreen -->
            <button 
              (click)="$event.stopPropagation(); toggleFullscreen()" 
              class="w-6 h-6 flex items-center justify-center rounded hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
              [title]="isFullscreen() ? 'Exit Fullscreen' : 'Enter Fullscreen'">
              <i [class]="isFullscreen() ? 'fa-solid fa-compress' : 'fa-solid fa-expand'" class="text-[10px]"></i> 
            </button>

            <!-- Copy -->
            <button 
              (click)="$event.stopPropagation(); copyToClipboard()" 
              class="flex items-center gap-1.5 text-[10px] font-mono font-bold py-1 px-2 rounded transition-all ml-1"
              [class]="copied() 
                ? 'bg-emerald-500/20 text-emerald-400' 
                : 'hover:bg-white/10 text-slate-400 hover:text-white'">
              @if (copied()) {
                <i class="fa-solid fa-check"></i> <span class="hidden sm:inline">COPIED</span>
              } @else {
                <i class="fa-regular fa-copy"></i> <span class="hidden sm:inline">COPY</span>
              }
            </button>
        </div>
      </div>
      
      <!-- Content Area -->
      <div [class.hidden]="!isExpanded()" [class]="contentClasses()">
        @if (isPreviewMode()) {
            <!-- GUI/Preview Mode -->
            <div class="w-full h-full bg-white relative animate-in flex flex-col">
                <iframe 
                    [src]="previewUrl()" 
                    class="w-full flex-1 border-0" 
                    sandbox="allow-scripts allow-modals allow-forms allow-popups"
                    title="Code Preview">
                </iframe>
            </div>
        } @else {
            <!-- Code Mode -->
            <pre class="m-0 p-4 overflow-auto text-[13px] leading-relaxed font-mono custom-scrollbar h-full w-full bg-[#282c34] text-[#abb2bf]"><code #codeElement [class]="languageClass()">{{ code() }}</code></pre>
        }
      </div>
    </div>
  `,
  styles: [`
    .custom-scrollbar::-webkit-scrollbar { height: 10px; width: 10px; }
    .custom-scrollbar::-webkit-scrollbar-corner { background: #21252b; }
    .custom-scrollbar::-webkit-scrollbar-track { background: #21252b; }
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #3e4451; border-radius: 5px; border: 2px solid #21252b; }
    .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: #565c6d; }
    .animate-in { animation: fadeIn 0.2s ease-out; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
  `]
})
export class CodeBlockComponent implements OnDestroy {
  code = input.required<string>();
  language = input<string>('');
  startExpanded = input<boolean>(true);

  private sanitizer = inject(DomSanitizer);
  
  copied = signal(false);
  isExpanded = signal(true);
  isFullscreen = signal(false);
  
  // Preview Logic
  isPreviewMode = signal(false);
  previewUrl = signal<SafeResourceUrl | null>(null);
  private currentObjectUrl: string | null = null;

  codeElement = viewChild<ElementRef>('codeElement');

  languageClass = computed(() => {
    const lang = this.language()?.toLowerCase() || 'plaintext';
    return `language-${lang}`;
  });

  canPreview = computed(() => {
    const l = this.language()?.toLowerCase();
    return l === 'html' || l === 'svg' || l === 'xml';
  });

  displayLanguage = computed(() => {
    const lang = this.language()?.toLowerCase();
    const map: Record<string, string> = {
      'js': 'JavaScript', 'javascript': 'JavaScript',
      'ts': 'TypeScript', 'typescript': 'TypeScript',
      'py': 'Python', 'python': 'Python',
      'json': 'JSON', 'html': 'HTML', 'css': 'CSS',
      'sh': 'Shell', 'bash': 'Bash',
      'yml': 'YAML', 'yaml': 'YAML', 'xml': 'XML', 'md': 'Markdown'
    };
    return map[lang || ''] || (lang ? lang.toUpperCase() : 'TEXT');
  });

  detectedFilename = computed(() => {
    const lines = this.code().split('\n').slice(0, 5);
    for (const line of lines) {
       // --- START OF FILE ... ---
       const startMatch = line.match(/---\s*START OF FILE\s+([\w\-\.\/]+)\s*---/i);
       if (startMatch) return startMatch[1].trim();

       // // filename: ... or // path/to/file.ext
       const fileMatch = line.match(/(?:\/\/|#|<!--|@)\s*(?:filename:|file:)?\s*([a-zA-Z0-9_\-\/]+\.[a-zA-Z0-9]+)\s*(?:-->)?$/i);
       if (fileMatch) return fileMatch[1].trim();
    }
    return null;
  });

  containerClasses = computed(() => {
    const base = "relative group overflow-hidden border bg-[#282c34] transition-all duration-300 flex flex-col";
    if (this.isFullscreen()) {
        return `${base} fixed inset-0 z-[100] m-0 rounded-none border-none h-screen w-screen shadow-none`;
    }
    return `${base} my-4 rounded-lg border-[#181a1f] shadow-xl hover:border-slate-600/50`;
  });

  contentClasses = computed(() => {
    if (this.isFullscreen()) {
        return "flex-1 relative overflow-hidden";
    }
    return "relative max-h-[600px] min-h-[100px]"; 
  });

  constructor() {
    effect(() => {
      this.isExpanded.set(this.startExpanded());
    }, { allowSignalWrites: true });

    effect(() => {
        // Syntax Highlighting
        const _code = this.code();
        const _class = this.languageClass();
        const _isPreview = this.isPreviewMode();
        
        if (!_isPreview && typeof hljs !== 'undefined' && this.codeElement()) {
            setTimeout(() => {
                const el = this.codeElement()!.nativeElement;
                el.removeAttribute('data-highlighted');
                el.className = _class;
                try {
                  hljs.highlightElement(el);
                } catch (e) {
                  console.warn('Highlight.js error:', e);
                }
            }, 0);
        }

        // Preview URL update
        if (_isPreview) {
            this.updatePreviewUrl(_code);
        }
    });
  }

  ngOnDestroy() {
      if (this.currentObjectUrl) {
          URL.revokeObjectURL(this.currentObjectUrl);
      }
  }
  
  updatePreviewUrl(content: string) {
      if (this.currentObjectUrl) {
          URL.revokeObjectURL(this.currentObjectUrl);
      }

      let blobContent = content;
      let type = 'text/html';
      const lang = this.language()?.toLowerCase();

      // HTML Handling
      if (lang === 'html') {
          // If it looks like a fragment (no html tag), wrap it with Tailwind and standard structure
          if (!content.trim().toLowerCase().startsWith('<!doctype') && !content.includes('<html')) {
              blobContent = `
                <!DOCTYPE html>
                <html>
                <head>
                    <meta charset="utf-8">
                    <meta name="viewport" content="width=device-width, initial-scale=1">
                    <script src="https://cdn.tailwindcss.com"></script>
                    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
                    <style>
                        body { background-color: transparent; }
                        /* Ensure scrollbars are visible but nice */
                        ::-webkit-scrollbar { width: 8px; height: 8px; }
                        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
                    </style>
                </head>
                <body class="p-4 bg-white min-h-screen">
                    ${content}
                </body>
                </html>
              `;
          }
      } 
      // SVG Handling - Wrap in HTML with checkerboard background for transparency visibility
      else if (lang === 'svg') {
          blobContent = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { 
                        margin: 0; 
                        display: flex; 
                        justify-content: center; 
                        align-items: center; 
                        min-height: 100vh;
                        background-color: #f0f0f0;
                        background-image:
                          linear-gradient(45deg, #ccc 25%, transparent 25%),
                          linear-gradient(-45deg, #ccc 25%, transparent 25%),
                          linear-gradient(45deg, transparent 75%, #ccc 75%),
                          linear-gradient(-45deg, transparent 75%, #ccc 75%);
                        background-size: 20px 20px;
                        background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
                    }
                    svg { max-width: 90%; max-height: 90%; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); background: white; }
                </style>
            </head>
            <body>
                ${content}
            </body>
            </html>
          `;
          type = 'text/html';
      } else if (lang === 'xml') {
          type = 'text/xml';
      }

      const blob = new Blob([blobContent], {type});
      this.currentObjectUrl = URL.createObjectURL(blob);
      this.previewUrl.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.currentObjectUrl));
  }

  togglePreview() {
      if (!this.canPreview()) return;
      this.isPreviewMode.update(v => !v);
      if (this.isPreviewMode()) {
          this.isExpanded.set(true);
      }
  }
  
  refreshPreview() {
      if (this.isPreviewMode()) {
          this.updatePreviewUrl(this.code());
      }
  }
  
  toggleExpanded() {
    this.isExpanded.update(v => !v);
    if (!this.isExpanded()) {
      this.isFullscreen.set(false);
    }
  }

  collapse() {
    this.isExpanded.set(false);
    this.isFullscreen.set(false);
  }

  toggleFullscreen() {
    this.isFullscreen.update(v => !v);
    if (this.isFullscreen()) {
        this.isExpanded.set(true);
    }
  }

  onEscape() {
    if (this.isFullscreen()) {
      this.toggleFullscreen();
    }
  }
  
  async copyToClipboard() {
    try {
        await navigator.clipboard.writeText(this.code());
        this.copied.set(true);
        setTimeout(() => this.copied.set(false), 2000);
    } catch (err) {
        console.error('Failed to copy!', err);
    }
  }

  downloadCode() {
    const lang = this.language()?.toLowerCase() || 'txt';
    const extMap: Record<string, string> = {
        'javascript': 'js', 'js': 'js',
        'typescript': 'ts', 'ts': 'ts',
        'python': 'py', 'py': 'py',
        'html': 'html', 'css': 'css', 'json': 'json',
        'markdown': 'md', 'md': 'md', 'yaml': 'yaml', 'xml': 'xml', 'sh': 'sh'
    };
    
    // Prefer detected filename
    let filename = this.detectedFilename();
    if (!filename) {
        const extension = extMap[lang] || lang;
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
        filename = `snippet_${timestamp}.${extension}`;
    }
    
    const blob = new Blob([this.code()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}