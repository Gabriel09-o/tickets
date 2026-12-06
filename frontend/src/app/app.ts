import { Component, OnInit, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { BACKEND_URL, WORKER_URL } from './config';

interface Ticket {
  id?: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  assigneeEmail: string;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: `
    <main style="max-width:800px;margin:2rem auto;font-family:sans-serif">
      <h1>Gestor de Tickets</h1>

      <h2>Nuevo ticket</h2>
      <input placeholder="Título" [(ngModel)]="nuevo.title" />
      <input placeholder="Descripción" [(ngModel)]="nuevo.description" />
      <input placeholder="Email del responsable" [(ngModel)]="nuevo.assigneeEmail" />
      <select [(ngModel)]="nuevo.priority">
        <option>LOW</option><option>MEDIUM</option><option>HIGH</option>
      </select>
      <button (click)="crear()">Crear</button>

      <h2>Tickets</h2>
      <table border="1" cellpadding="6" style="width:100%;border-collapse:collapse">
        <tr><th>#</th><th>Título</th><th>Prioridad</th><th>Responsable</th><th>Estado</th><th></th></tr>
        @for (t of tickets(); track t.id) {
          <tr>
            <td>{{ t.id }}</td>
            <td>{{ t.title }}</td>
            <td>{{ t.priority }}</td>
            <td>{{ t.assigneeEmail }}</td>
            <td>
              <select [ngModel]="t.status" (ngModelChange)="cambiarEstado(t, $event)">
                <option>OPEN</option><option>IN_PROGRESS</option><option>CLOSED</option>
              </select>
            </td>
            <td><button (click)="eliminar(t.id!)">Eliminar</button></td>
          </tr>
        }
      </table>

      <h2>Agente de IA</h2>
      <input style="width:70%" placeholder="Ej: ¿Cuántos tickets abiertos hay?" [(ngModel)]="pregunta" />
      <button (click)="preguntar()" [disabled]="cargando()">Preguntar</button>
      <p style="white-space:pre-wrap;background:#f2f2f2;padding:1rem">{{ respuesta() }}</p>
    </main>
  `,
})
export class App implements OnInit {
  tickets = signal<Ticket[]>([]);
  respuesta = signal('');
  cargando = signal(false);
  pregunta = '';
  nuevo: Ticket = { title: '', description: '', status: 'OPEN', priority: 'MEDIUM', assigneeEmail: '' };

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.cargar();
  }

  cargar() {
    this.http.get<Ticket[]>(`${BACKEND_URL}/api/tickets`).subscribe((d) => this.tickets.set(d));
  }

  crear() {
    this.http.post(`${BACKEND_URL}/api/tickets`, this.nuevo).subscribe(() => {
      this.nuevo = { title: '', description: '', status: 'OPEN', priority: 'MEDIUM', assigneeEmail: '' };
      this.cargar();
    });
  }

  cambiarEstado(t: Ticket, status: string) {
    this.http.put(`${BACKEND_URL}/api/tickets/${t.id}`, { ...t, status }).subscribe(() => this.cargar());
  }

  eliminar(id: number) {
    this.http.delete(`${BACKEND_URL}/api/tickets/${id}`).subscribe(() => this.cargar());
  }

  preguntar() {
    this.cargando.set(true);
    this.http.post<{ answer?: string; error?: string }>(`${WORKER_URL}/agent`, { question: this.pregunta })
      .subscribe({
        next: (r) => { this.respuesta.set(r.answer ?? r.error ?? ''); this.cargando.set(false); },
        error: (e) => { this.respuesta.set('Error: ' + e.message); this.cargando.set(false); },
      });
  }
}
