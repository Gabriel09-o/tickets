package com.ejemplo.tickets;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/tickets")
@CrossOrigin(origins = "*")
public class TicketController {
    private final TicketRepository repo;
    private final NotificationService notifier;

    public TicketController(TicketRepository repo, NotificationService notifier) {
        this.repo = repo;
        this.notifier = notifier;
    }

    @GetMapping
    public List<Ticket> list(@RequestParam(required = false) String status) {
        return (status == null || status.isBlank()) ? repo.findAll() : repo.findByStatus(status);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Ticket> get(@PathVariable Long id) {
        return repo.findById(id).map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }

    @PostMapping
    public Ticket create(@RequestBody Ticket t) {
        t.id = null;
        Ticket saved = repo.save(t);
        notifier.notify(saved, "creado");
        return saved;
    }

    @PutMapping("/{id}")
    public ResponseEntity<Ticket> update(@PathVariable Long id, @RequestBody Ticket body) {
        return repo.findById(id).map(t -> {
            t.title = body.title;
            t.description = body.description;
            t.status = body.status;
            t.priority = body.priority;
            t.assigneeEmail = body.assigneeEmail;
            Ticket saved = repo.save(t);
            notifier.notify(saved, "actualizado");
            return ResponseEntity.ok(saved);
        }).orElse(ResponseEntity.notFound().build());
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        repo.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
