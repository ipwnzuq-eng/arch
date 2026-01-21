import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-phase-indicator',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="grid grid-cols-4 gap-2 mb-6 p-4 bg-slate-900 rounded-lg border border-slate-800">
      @for (phase of phases; track phase.id) {
        <div [class]="activePhase() === phase.id ? 'bg-emerald-500/10 border-emerald-500' : 'bg-slate-800/50 border-transparent'"
             class="border rounded p-2 flex flex-col items-center justify-center transition-all duration-300">
          <i [class]="phase.icon" 
             [class]="activePhase() === phase.id ? 'text-emerald-400' : 'text-slate-600'"
             class="text-lg mb-1"></i>
          <span [class]="activePhase() === phase.id ? 'text-emerald-400' : 'text-slate-600'"
                class="text-[10px] uppercase font-bold tracking-wider text-center">
            {{ phase.label }}
          </span>
        </div>
      }
    </div>
  `
})
export class PhaseIndicatorComponent {
  // We can try to detect phase from content or let user toggle. 
  // For now, it's a static visual aiding the persona.
  activePhase = input<number>(1); 

  phases = [
    { id: 1, label: 'Blueprint', icon: 'fa-solid fa-compass-drafting' },
    { id: 2, label: 'Build', icon: 'fa-solid fa-code' },
    { id: 3, label: 'Audit', icon: 'fa-solid fa-shield-halved' },
    { id: 4, label: 'Ops', icon: 'fa-solid fa-rocket' },
  ];
}