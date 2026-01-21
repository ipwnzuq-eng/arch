import { Component, input, output, signal, computed, effect, ElementRef, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface Command {
  id: string;
  label: string;
  category: string;
  icon: string;
  action: () => void;
}

@Component({
  selector: 'app-command-palette',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed inset-0 z-50 flex items-start justify-center pt-[15vh] px-4 font-sans">
      <!-- Backdrop -->
      <div class="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity" (click)="close.emit()"></div>

      <!-- Modal -->
      <div class="relative w-full max-w-xl bg-slate-900 border border-slate-700 rounded-xl shadow-2xl overflow-hidden animate-in">
        
        <!-- Search Input -->
        <div class="flex items-center border-b border-slate-800 px-4 py-4">
          <i class="fa-solid fa-terminal text-emerald-500 mr-3 text-lg"></i>
          <input 
            #searchInput
            type="text" 
            [(ngModel)]="query" 
            (keydown)="onKeyDown($event)"
            class="w-full bg-transparent border-none focus:ring-0 focus:outline-none text-slate-100 placeholder-slate-500 font-mono text-base"
            placeholder="Type a command..."
            autofocus
          >
          <div class="hidden sm:flex items-center gap-1 text-[10px] text-slate-600 font-mono border border-slate-800 rounded px-1.5 py-0.5 bg-slate-950">
            <span>ESC</span>
          </div>
        </div>

        <!-- Command List -->
        <div class="max-h-[50vh] overflow-y-auto custom-scrollbar">
          @if (filteredCommands().length === 0) {
            <div class="text-center py-12 text-slate-500 text-sm font-mono">
              No matching commands.
            </div>
          }

          @for (group of groupedCommands(); track group.category) {
            <div class="py-2">
              <div class="px-4 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider sticky top-0 bg-slate-900/95 backdrop-blur z-10">
                {{ group.category }}
              </div>
              @for (cmd of group.commands; track cmd.id) {
                <button 
                  (click)="selectCommand(cmd)"
                  (mouseenter)="activeIndex.set(getGlobalIndex(cmd))"
                  class="w-full flex items-center gap-3 px-4 py-3 text-left text-sm transition-colors duration-75 border-l-2"
                  [class]="activeIndex() === getGlobalIndex(cmd) 
                    ? 'border-emerald-500 text-emerald-100 bg-emerald-500/10' 
                    : 'border-transparent text-slate-400 hover:text-slate-200'"
                >
                  <div [class]="activeIndex() === getGlobalIndex(cmd) ? 'text-emerald-400' : 'text-slate-600'" 
                       class="w-6 text-center transition-colors">
                    <i [class]="cmd.icon"></i>
                  </div>
                  <span class="font-medium">{{ cmd.label }}</span>
                  @if (activeIndex() === getGlobalIndex(cmd)) {
                     <i class="fa-solid fa-turn-down fa-rotate-90 ml-auto text-xs opacity-50"></i>
                  }
                </button>
              }
            </div>
          }
        </div>

        <!-- Footer -->
        <div class="bg-slate-950 px-4 py-2 border-t border-slate-800 flex justify-between items-center text-[10px] text-slate-500 font-mono">
          <div class="flex gap-4">
            <span><i class="fa-solid fa-arrows-up-down mr-1"></i>Navigate</span>
            <span><i class="fa-solid fa-arrow-turn-down fa-rotate-90 mr-1"></i>Select</span>
          </div>
          <span>Jsi Architect 2026</span>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .animate-in { animation: popIn 0.15s cubic-bezier(0.16, 1, 0.3, 1); }
    @keyframes popIn {
      from { opacity: 0; transform: scale(0.96) translateY(-10px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
  `]
})
export class CommandPaletteComponent {
  commands = input.required<Command[]>();
  close = output<void>();

  query = signal('');
  activeIndex = signal(0);
  
  filteredCommands = computed(() => {
    const q = this.query().toLowerCase();
    return this.commands().filter(cmd => 
      cmd.label.toLowerCase().includes(q) || 
      cmd.category.toLowerCase().includes(q)
    );
  });

  groupedCommands = computed(() => {
    const groups: {category: string, commands: Command[]}[] = [];
    const filtered = this.filteredCommands();
    const order = ['Workflow', 'Agent Actions', 'System'];
    
    filtered.forEach(cmd => {
      let group = groups.find(g => g.category === cmd.category);
      if (!group) {
        group = { category: cmd.category, commands: [] };
        groups.push(group);
      }
      group.commands.push(cmd);
    });
    
    return groups.sort((a, b) => {
      const idxA = order.indexOf(a.category);
      const idxB = order.indexOf(b.category);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
    });
  });

  getGlobalIndex(cmd: Command): number {
    return this.filteredCommands().indexOf(cmd);
  }

  onKeyDown(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const max = this.filteredCommands().length - 1;
      this.activeIndex.update(i => i < max ? i + 1 : 0);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const max = this.filteredCommands().length - 1;
      this.activeIndex.update(i => i > 0 ? i - 1 : max);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const selected = this.filteredCommands()[this.activeIndex()];
      if (selected) this.selectCommand(selected);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      this.close.emit();
    }
  }

  selectCommand(cmd: Command) {
    cmd.action();
    this.close.emit();
  }
  
  constructor() {
      effect(() => {
          this.query();
          this.activeIndex.set(0);
      });
  }
}