package com.ejemplo.tickets;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import java.util.Map;

@Service
public class NotificationService {
    @Value("${worker.url:}")
    private String workerUrl;
    @Value("${worker.token:}")
    private String token;

    private final RestClient client = RestClient.create();

    public void notify(Ticket t, String event) {
        if (workerUrl.isBlank() || t.assigneeEmail == null || t.assigneeEmail.isBlank()) return;
        try {
            client.post()
                .uri(workerUrl + "/notify")
                .header("Authorization", "Bearer " + token)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                    "to", t.assigneeEmail,
                    "subject", "Ticket #" + t.id + " " + event,
                    "text", "Ticket: " + t.title + "\nEstado: " + t.status + "\nPrioridad: " + t.priority))
                .retrieve()
                .toBodilessEntity();
        } catch (Exception e) {
            System.err.println("No se pudo notificar: " + e.getMessage());
        }
    }
}
