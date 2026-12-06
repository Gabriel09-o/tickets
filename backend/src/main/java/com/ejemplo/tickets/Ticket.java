package com.ejemplo.tickets;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
public class Ticket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String title;
    @Column(length = 2000)
    public String description;
    public String status = "OPEN";      // OPEN, IN_PROGRESS, CLOSED
    public String priority = "MEDIUM";  // LOW, MEDIUM, HIGH
    public String assigneeEmail;
    public LocalDateTime createdAt = LocalDateTime.now();
}
