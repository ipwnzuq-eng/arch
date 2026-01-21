import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ChatSession } from '../services/db.service';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="fixed inset-y-0 left-0 z-40 w-72 bg-[#0f172a] border-r border-slate-800 transform transition-transform duration-300 ease-in-out flex flex-col shadow-2xl"
         [class.translate-x-0]="isOpen()"
         [class.-translate-x-full]="!isOpen()">
      
      <!-- Header -->
      <div class="p-4 border-b border-slate-800 flex items-center justify-between">
        <h2 class="text-sm font-bold text-white tracking-widest uppercase font-mono">
          <i class="fa-solid fa-database mr-2 text-emerald-500"></i>PROJECTS
        </h2>
        <button (click)="close.emit()" class="text-slate-500 hover:text-white transition-colors">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <!-- New Chat Button -->
      <div class="p-4">
        <button (click)="newChat.emit()" 
                class="w-full py-2 px-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded flex items-center justify-center gap-2 transition-colors font-mono text-sm font-bold shadow-lg shadow-emerald-900/20">
          <i class="fa-solid fa-plus"></i> NEW ARCHITECTURE
        </button>
      </div>

      <!-- Session List -->
      <div class="flex-1 overflow-y-auto custom-scrollbar px-2">
        @if (sessions().length === 0) {
          <div class="text-center py-8 text-slate-600 font-mono text-xs">
            No saved sessions.
          </div>
        }

        @for (session of sessions(); track session.id) {
          <div class="group relative mb-2 p-3 rounded cursor-pointer transition-all duration-200 border border-transparent hover:border-slate-700"
               [class]="activeSessionId() === session.id ? 'bg-slate-800/80 border-slate-700' : 'hover:bg-slate-800/40'"
               (click)="selectSession.emit(session)">
            
            <div class="flex items-start justify-between mb-1">
              <span class="font-bold text-xs text-slate-200 truncate pr-2 font-mono">{{ session.title }}</span>
              <!-- Delete Button (Visible on hover or active) -->
              <button (click)="$event.stopPropagation(); deleteSession.emit(session.id)"
                      class="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all p-1">
                <i class="fa-solid fa-trash-can text-[10px]"></i>
              </button>
            </div>
            
            <div class="text-[10px] text-slate-500 line-clamp-2 leading-relaxed font-sans">
              {{ session.previewSnippet || 'No preview available' }}
            </div>
            
            <div class="mt-2 text-[9px] text-slate-600 font-mono text-right">
              {{ session.lastModified | date:'short' }}
            </div>
          </div>
        }
      </div>

      <!-- Footer -->
      <div class="p-4 border-t border-slate-800 text-[10px] text-slate-600 font-mono text-center">
        IndexedDB Storage v1.0
      </div>
    </div>

    <!-- Backdrop -->
    @if (isOpen()) {
      <div class="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm transition-opacity" 
           (click)="close.emit()"></div>
    }
  `
})
export class SidebarComponent {
  isOpen = input.required<boolean>();
  sessions = input.required<ChatSession[]>();
  activeSessionId = input<string | null>(null);

  close = output<void>();
  newChat = output<void>();
  selectSession = output<ChatSession>();
  deleteSession = output<string>();
}