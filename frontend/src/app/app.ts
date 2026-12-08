import { Component, OnInit, computed, signal } from '@angular/core';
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

interface Msg {
  from: 'user' | 'bot';
  text: string;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  template: `
    <header class="top">
      <div class="wrap brand">
        <div class="logo">🎫</div>
        <div>
          <h1>Gestor de Tickets</h1>
          <p>Soporte simple, rápido y con asistente de IA</p>
        </div>
      </div>
    </header>

    <main class="wrap">
      <section class="stats">
        <div class="stat"><b>{{ total() }}</b><span>Total</span></div>
        <div class="stat blue"><b>{{ abiertos() }}</b><span>Abiertos</span></div>
        <div class="stat amber"><b>{{ enProgreso() }}</b><span>En progreso</span></div>
        <div class="stat green"><b>{{ cerrados() }}</b><span>Cerrados</span></div>
      </section>

      <section class="card">
        <h2>Nuevo ticket</h2>
        <div class="form">
          <input class="f-title" placeholder="Título *" [(ngModel)]="nuevo.title" />
          <input class="f-desc" placeholder="Descripción" [(ngModel)]="nuevo.description" />
          <input class="f-mail" type="email" placeholder="Email del responsable" [(ngModel)]="nuevo.assigneeEmail" />
          <select class="f-prio" [(ngModel)]="nuevo.priority">
            <option value="LOW">Prioridad baja</option>
            <option value="MEDIUM">Prioridad media</option>
            <option value="HIGH">Prioridad alta</option>
          </select>
          <button class="btn" (click)="crear()" [disabled]="!nuevo.title.trim() || guardando()">
            {{ guardando() ? 'Creando…' : 'Crear ticket' }}
          </button>
        </div>
        @if (error()) {
          <p class="error">{{ error() }}</p>
        }
      </section>

      <section class="card">
        <div class="card-head">
          <h2>Tickets</h2>
          <div class="filters">
            @for (f of filtros; track f.value) {
              <button class="chip" [class.active]="filtro() === f.value" (click)="filtro.set(f.value)">{{ f.label }}</button>
            }
          </div>
        </div>

        @if (cargando()) {
          <p class="muted">Cargando tickets… (si el servidor estaba dormido puede tardar cerca de 1 minuto)</p>
        } @else if (visibles().length === 0) {
          <p class="muted empty">No hay tickets para mostrar.</p>
        } @else {
          <div class="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Ticket</th><th>Prioridad</th><th>Responsable</th><th>Estado</th><th></th></tr>
              </thead>
              <tbody>
                @for (t of visibles(); track t.id) {
                  <tr>
                    <td class="id">{{ t.id }}</td>
                    <td>
                      <div class="t-title">{{ t.title }}</div>
                      @if (t.description) {
                        <div class="t-desc">{{ t.description }}</div>
                      }
                    </td>
                    <td><span class="badge" [class]="'badge prio-' + t.priority">{{ prioLabel(t.priority) }}</span></td>
                    <td class="mail">{{ t.assigneeEmail || '—' }}</td>
                    <td>
                      <select class="status" [class]="'status st-' + t.status" [ngModel]="t.status" (ngModelChange)="cambiarEstado(t, $event)">
                        <option value="OPEN">Abierto</option>
                        <option value="IN_PROGRESS">En progreso</option>
                        <option value="CLOSED">Cerrado</option>
                      </select>
                    </td>
                    <td><button class="del" title="Eliminar" (click)="eliminar(t.id!)">🗑</button></td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>

      <section class="card">
        <h2>🤖 Asistente de IA</h2>
        <p class="muted">Pregunta por tus tickets. El agente lee los datos reales del backend.</p>

        <div class="chat">
          @if (mensajes().length === 0) {
            <div class="chat-empty">Prueba con una de las sugerencias de abajo.</div>
          }
          @for (m of mensajes(); track $index) {
            <div class="msg" [class.user]="m.from === 'user'" [class.bot]="m.from === 'bot'">{{ m.text }}</div>
          }
          @if (pensando()) {
            <div class="msg bot">Pensando…</div>
          }
        </div>

        <div class="suggest">
          @for (s of sugerencias; track s) {
            <button class="chip" (click)="preguntar(s)" [disabled]="pensando()">{{ s }}</button>
          }
        </div>

        <div class="ask">
          <input placeholder="Escribe tu pregunta…" [(ngModel)]="pregunta" (keyup.enter)="preguntar()" />
          <button class="btn" (click)="preguntar()" [disabled]="pensando() || !pregunta.trim()">Enviar</button>
        </div>
      </section>
    </main>
  `,
  styles: `
    :host { display: block; padding-bottom: 3rem; }
    .wrap { max-width: 960px; margin: 0 auto; padding: 0 1rem; }
    .top { padding: 2rem 0 1rem; }
    .brand { display: flex; align-items: center; gap: 1rem; }
    .logo { font-size: 2rem; width: 56px; height: 56px; display: grid; place-items: center; border-radius: 16px; background: #fff; box-shadow: 0 4px 14px rgba(79, 70, 229, .18); }
    h1 { margin: 0; font-size: 1.7rem; letter-spacing: -.02em; }
    .brand p { margin: .15rem 0 0; color: #64748b; }
    h2 { margin: 0 0 1rem; font-size: 1.1rem; }

    .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: .75rem; margin: 1rem 0; }
    .stat { background: #fff; border-radius: 14px; padding: 1rem; box-shadow: 0 1px 3px rgba(15, 23, 42, .08); border-left: 4px solid #94a3b8; }
    .stat b { display: block; font-size: 1.7rem; }
    .stat span { color: #64748b; font-size: .85rem; }
    .stat.blue { border-color: #3b82f6; } .stat.amber { border-color: #f59e0b; } .stat.green { border-color: #22c55e; }

    .card { background: #fff; border-radius: 16px; padding: 1.25rem; margin-bottom: 1rem; box-shadow: 0 1px 3px rgba(15, 23, 42, .08); }
    .card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: .5rem; }
    .card-head h2 { margin: 0; }

    input, select { font: inherit; padding: .6rem .75rem; border: 1px solid #cbd5e1; border-radius: 10px; background: #fff; color: inherit; min-width: 0; }
    input:focus, select:focus { outline: 2px solid #818cf8; border-color: transparent; }
    .form { display: grid; grid-template-columns: 1fr 1fr; gap: .6rem; }
    .btn { font: inherit; font-weight: 600; padding: .6rem 1.1rem; border: 0; border-radius: 10px; background: #4f46e5; color: #fff; cursor: pointer; }
    .btn:hover:not(:disabled) { background: #4338ca; }
    .btn:disabled { opacity: .5; cursor: not-allowed; }
    .error { color: #b91c1c; margin: .75rem 0 0; }
    .muted { color: #64748b; margin: 0 0 .75rem; }
    .empty { text-align: center; padding: 1.5rem 0; margin: 0; }

    .chip { font: inherit; font-size: .85rem; padding: .35rem .8rem; border: 1px solid #cbd5e1; border-radius: 999px; background: #fff; cursor: pointer; color: #334155; }
    .chip:hover:not(:disabled) { background: #eef2ff; }
    .chip.active { background: #4f46e5; color: #fff; border-color: #4f46e5; }
    .filters { display: flex; gap: .4rem; flex-wrap: wrap; }

    .table-wrap { overflow-x: auto; margin-top: .75rem; }
    table { width: 100%; border-collapse: collapse; }
    th { text-align: left; font-size: .75rem; text-transform: uppercase; letter-spacing: .04em; color: #64748b; padding: .5rem .6rem; border-bottom: 1px solid #e2e8f0; }
    td { padding: .75rem .6rem; border-bottom: 1px solid #f1f5f9; vertical-align: middle; }
    .id { color: #94a3b8; font-variant-numeric: tabular-nums; }
    .t-title { font-weight: 600; }
    .t-desc { color: #64748b; font-size: .85rem; margin-top: .15rem; }
    .mail { color: #475569; font-size: .9rem; }
    .badge { display: inline-block; padding: .2rem .65rem; border-radius: 999px; font-size: .78rem; font-weight: 600; }
    .prio-LOW { background: #f1f5f9; color: #475569; }
    .prio-MEDIUM { background: #dbeafe; color: #1d4ed8; }
    .prio-HIGH { background: #fee2e2; color: #b91c1c; }
    .status { padding: .3rem .6rem; border-radius: 999px; font-size: .82rem; font-weight: 600; border: 0; cursor: pointer; }
    .st-OPEN { background: #dbeafe; color: #1d4ed8; }
    .st-IN_PROGRESS { background: #fef3c7; color: #b45309; }
    .st-CLOSED { background: #dcfce7; color: #15803d; }
    .del { border: 0; background: transparent; cursor: pointer; font-size: 1.05rem; opacity: .6; }
    .del:hover { opacity: 1; }

    .chat { background: #f8fafc; border-radius: 12px; padding: .75rem; min-height: 110px; max-height: 320px; overflow-y: auto; display: flex; flex-direction: column; gap: .5rem; }
    .chat-empty { color: #94a3b8; text-align: center; margin: auto; }
    .msg { max-width: 80%; padding: .55rem .85rem; border-radius: 14px; white-space: pre-wrap; line-height: 1.4; }
    .msg.user { align-self: flex-end; background: #4f46e5; color: #fff; border-bottom-right-radius: 4px; }
    .msg.bot { align-self: flex-start; background: #fff; border: 1px solid #e2e8f0; border-bottom-left-radius: 4px; }
    .suggest { display: flex; gap: .4rem; flex-wrap: wrap; margin: .75rem 0; }
    .ask { display: flex; gap: .5rem; }
    .ask input { flex: 1; }

    @media (max-width: 640px) {
      .stats { grid-template-columns: repeat(2, 1fr); }
      .form { grid-template-columns: 1fr; }
    }
  `,
})
export class App implements OnInit {
  tickets = signal<Ticket[]>([]);
  cargando = signal(true);
  guardando = signal(false);
  error = signal('');
  filtro = signal('ALL');
  mensajes = signal<Msg[]>([]);
  pensando = signal(false);
  pregunta = '';

  filtros = [
    { value: 'ALL', label: 'Todos' },
    { value: 'OPEN', label: 'Abiertos' },
    { value: 'IN_PROGRESS', label: 'En progreso' },
    { value: 'CLOSED', label: 'Cerrados' },
  ];
  sugerencias = ['¿Cuántos tickets abiertos hay?', 'Dame el detalle del ticket 1', '¿Qué tickets son de prioridad alta?'];

  nuevo: Ticket = this.vacio();

  total = computed(() => this.tickets().length);
  abiertos = computed(() => this.tickets().filter((t) => t.status === 'OPEN').length);
  enProgreso = computed(() => this.tickets().filter((t) => t.status === 'IN_PROGRESS').length);
  cerrados = computed(() => this.tickets().filter((t) => t.status === 'CLOSED').length);
  visibles = computed(() => {
    const f = this.filtro();
    return f === 'ALL' ? this.tickets() : this.tickets().filter((t) => t.status === f);
  });

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.cargar();
  }

  private vacio(): Ticket {
    return { title: '', description: '', status: 'OPEN', priority: 'MEDIUM', assigneeEmail: '' };
  }

  prioLabel(p: string) {
    return ({ LOW: 'Baja', MEDIUM: 'Media', HIGH: 'Alta' } as Record<string, string>)[p] ?? p;
  }

  cargar() {
    this.http.get<Ticket[]>(`${BACKEND_URL}/api/tickets`).subscribe({
      next: (d) => {
        this.tickets.set(d);
        this.cargando.set(false);
      },
      error: () => {
        this.error.set('No se pudo conectar con el backend. Si estaba dormido, espera 1 minuto y recarga.');
        this.cargando.set(false);
      },
    });
  }

  crear() {
    this.guardando.set(true);
    this.error.set('');
    this.http.post(`${BACKEND_URL}/api/tickets`, this.nuevo).subscribe({
      next: () => {
        this.nuevo = this.vacio();
        this.guardando.set(false);
        this.cargar();
      },
      error: () => {
        this.error.set('No se pudo crear el ticket.');
        this.guardando.set(false);
      },
    });
  }

  cambiarEstado(t: Ticket, status: string) {
    this.http.put(`${BACKEND_URL}/api/tickets/${t.id}`, { ...t, status }).subscribe(() => this.cargar());
  }

  eliminar(id: number) {
    if (!confirm('¿Eliminar este ticket?')) return;
    this.http.delete(`${BACKEND_URL}/api/tickets/${id}`).subscribe(() => this.cargar());
  }

  preguntar(texto?: string) {
    const q = (texto ?? this.pregunta).trim();
    if (!q) return;
    this.mensajes.update((m) => [...m, { from: 'user', text: q }]);
    this.pregunta = '';
    this.pensando.set(true);
    this.http.post<{ answer?: string; error?: string }>(`${WORKER_URL}/agent`, { question: q }).subscribe({
      next: (r) => {
        this.mensajes.update((m) => [...m, { from: 'bot', text: r.answer ?? r.error ?? 'Sin respuesta' }]);
        this.pensando.set(false);
      },
      error: () => {
        this.mensajes.update((m) => [...m, { from: 'bot', text: 'No pude consultar al agente. Intenta de nuevo.' }]);
        this.pensando.set(false);
      },
    });
  }
}
